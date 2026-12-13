-- 011: un propietari pot tenir un o més representants (taula de relació propietari_representants).
-- Mateixes convencions que immoble_propietaris (007): afegit_el amb DEFAULT, ultima_mod amb trigger.
-- Si s'elimina el propietari, se'n van les seves files (CASCADE). Un representant assignat a algun propietari no es
-- pot eliminar (sense ON DELETE: FK_VIOLADA), igual que un representant signant d'un contracte.
-- No es reconstrueix cap taula.
--
-- Dades: cada propietaris.id_representant no nul es copia a la taula nova, i després es posa a NULL. La columna
-- propietaris.id_representant ES QUEDA A LA BD, SEMPRE A NULL I SENSE ÚS: l'app ja no la llegeix ni l'escriu. Es buida
-- perquè la seva FK no continuï impedint eliminar un representant que ja no està assignat a ningú.
-- L'UPDATE fa saltar el trigger propietaris_ultima_mod: els propietaris que tenien representant queden amb ultima_mod
-- = el moment de la migració. És acceptable.

CREATE TABLE propietari_representants (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    id_propietari    INTEGER NOT NULL,
    id_representant  INTEGER NOT NULL,
    afegit_el        TEXT NOT NULL DEFAULT (datetime('now')),
    ultima_mod       TEXT,
    UNIQUE (id_propietari, id_representant),
    FOREIGN KEY (id_propietari) REFERENCES propietaris(id) ON DELETE CASCADE,
    FOREIGN KEY (id_representant) REFERENCES representants(id)
);

CREATE INDEX idx_propietari_representants_representant ON propietari_representants (id_representant);

CREATE TRIGGER propietari_representants_ultima_mod AFTER UPDATE ON propietari_representants
WHEN NEW.ultima_mod IS OLD.ultima_mod
BEGIN
    UPDATE propietari_representants SET ultima_mod = datetime('now') WHERE id = NEW.id;
END;

INSERT INTO propietari_representants (id_propietari, id_representant)
SELECT id, id_representant FROM propietaris WHERE id_representant IS NOT NULL ORDER BY id;

UPDATE propietaris SET id_representant = NULL WHERE id_representant IS NOT NULL;
