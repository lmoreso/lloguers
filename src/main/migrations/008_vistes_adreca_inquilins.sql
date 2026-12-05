-- 008_vistes_adreca_inquilins
-- Torna a crear les vistes de les revisions de lloguer (no tenen dades: és segur).
--   * immoble_adreca: abans era NULL si faltava num_via o pis (concatenar amb NULL dona NULL).
--   * inquilins_noms: els dos noms s'uneixen amb ' / ' (abans, ' i ').
-- La resta de columnes, iguals que a la 006 (mateix nom i mateix ordre).
-- No s'edita la 006.

DROP VIEW IF EXISTS v_cartes_pendents;
DROP VIEW IF EXISTS v_revisions_lloguer;

CREATE VIEW v_revisions_lloguer AS
SELECT
    r.id                  AS id_revisio,
    r.id_contracte        AS id_contracte,
    r.data_efecte         AS data_efecte,
    strftime('%d/%m/%Y', r.data_efecte) AS data_efecte_text,
    r.lloguer_anterior    AS lloguer_anterior,
    CASE WHEN r.cts_anterior >= 100000
         THEN printf('%d.%03d,%02d', r.cts_anterior / 100000, r.cts_anterior / 100 % 1000, r.cts_anterior % 100)
         ELSE printf('%d,%02d', r.cts_anterior / 100, r.cts_anterior % 100) END AS lloguer_anterior_text,
    r.increment_aplicat   AS increment_aplicat,
    CASE WHEN r.increment_aplicat < 0 THEN '-' ELSE '' END ||
    CASE WHEN r.cts_increment >= 100000
         THEN printf('%d.%03d,%02d', r.cts_increment / 100000, r.cts_increment / 100 % 1000, r.cts_increment % 100)
         ELSE printf('%d,%02d', r.cts_increment / 100, r.cts_increment % 100) END AS increment_text,
    r.lloguer_nou         AS lloguer_nou,
    CASE WHEN r.cts_nou >= 100000
         THEN printf('%d.%03d,%02d', r.cts_nou / 100000, r.cts_nou / 100 % 1000, r.cts_nou % 100)
         ELSE printf('%d,%02d', r.cts_nou / 100, r.cts_nou % 100) END AS lloguer_nou_text,
    r.percentatge         AS percentatge,
    CASE WHEN r.percentatge IS NOT NULL
         THEN replace(printf('%.2f', r.percentatge), '.', ',') END AS percentatge_text,
    r.pct_efectiu         AS percentatge_efectiu,
    CASE WHEN r.pct_efectiu IS NOT NULL
         THEN replace(printf('%.2f', r.pct_efectiu), '.', ',') END AS percentatge_efectiu_text,
    r.data_enviament      AS data_enviament,
    strftime('%d/%m/%Y', r.data_enviament) AS data_enviament_text,
    r.comentari           AS comentari,
    c.data_inici          AS contracte_data_inici,
    strftime('%d/%m/%Y', c.data_inici) AS contracte_data_inici_text,

    q.id                  AS inquili_id,
    q.nom                 AS inquili_nom,
    q.cognoms             AS inquili_cognoms,
    trim(coalesce(q.nom, '') || ' ' || coalesce(q.cognoms, '')) AS inquili_nom_complet,
    q.nif                 AS inquili_nif,
    q.telefon_1           AS inquili_telefon,
    q.ck_tel1_wassap      AS inquili_whatsapp,
    q.ck_tel1_bizum       AS inquili_bizum,

    q2.id                 AS inquili2_id,
    q2.nom                AS inquili2_nom,
    q2.cognoms            AS inquili2_cognoms,
    CASE WHEN q2.id IS NOT NULL
         THEN trim(coalesce(q2.nom, '') || ' ' || coalesce(q2.cognoms, '')) END AS inquili2_nom_complet,
    q2.nif                AS inquili2_nif,
    q2.telefon_1          AS inquili2_telefon,
    q2.ck_tel1_wassap     AS inquili2_whatsapp,
    q2.ck_tel1_bizum      AS inquili2_bizum,

    -- Canvi: ' / ' en lloc de ' i '.
    CASE WHEN q2.id IS NULL
         THEN trim(coalesce(q.nom, '') || ' ' || coalesce(q.cognoms, ''))
         ELSE trim(coalesce(q.nom, '') || ' ' || coalesce(q.cognoms, ''))
              || ' / ' || trim(coalesce(q2.nom, '') || ' ' || coalesce(q2.cognoms, '')) END AS inquilins_noms,

    i.id                  AS immoble_id,
    i.via                 AS immoble_via,
    i.num_via             AS immoble_num_via,
    i.pis                 AS immoble_pis,
    i.porta               AS immoble_porta,
    i.codi_postal         AS immoble_codi_postal,
    i.localitat           AS immoble_localitat,
    i.provincia           AS immoble_provincia,
    i.ref_catastral       AS immoble_ref_catastral,
    -- Canvi: cada part opcional només si té valor (abans, un NULL feia NULL tota l'adreça).
    trim(
        coalesce(i.via, '')
        || CASE WHEN coalesce(i.num_via, '') <> '' THEN ' '  || i.num_via ELSE '' END
        || CASE WHEN coalesce(i.pis, '')     <> '' THEN ', ' || i.pis     ELSE '' END
        || CASE WHEN coalesce(i.porta, '')   <> '' THEN ' '  || i.porta   ELSE '' END
    )                     AS immoble_adreca
FROM (
    SELECT r.*,
           CAST(round(abs(r.lloguer_anterior) * 100) AS INTEGER) AS cts_anterior,
           CAST(round(abs(r.increment_aplicat) * 100) AS INTEGER) AS cts_increment,
           CAST(round(abs(r.lloguer_nou) * 100) AS INTEGER) AS cts_nou,
           CASE WHEN r.lloguer_anterior > 0
                THEN round(r.increment_aplicat * 100.0 / r.lloguer_anterior, 2) END AS pct_efectiu
    FROM revisions_lloguer r
) r
JOIN contractes c ON c.id = r.id_contracte
JOIN inquilins q ON q.id = c.id_inquili
LEFT JOIN inquilins q2 ON q2.id = c.id_inquili_2
JOIN inmobles i ON i.id = c.id_inmoble;

-- Les cartes pendents d'enviar: sense data d'enviament i sense increments de 0 € (un lloguer congelat no porta carta).
-- Aquesta és la vista que fa servir el LibreOffice. Igual que a la 006.
CREATE VIEW v_cartes_pendents AS
SELECT * FROM v_revisions_lloguer
WHERE data_enviament IS NULL AND round(increment_aplicat, 2) <> 0
ORDER BY data_efecte, inquili_cognoms, inquili_nom;
