-- 007: propietaris, relació immoble-propietaris, email i IBAN, i dues dades del cadastre.
-- Només AFEGEIX objectes: no toca cap dada. Les columnes noves no porten CHECK (les validacions són a l'app i al Main).
-- Que els percentatges dels propietaris d'un immoble sumin 100 no es pot imposar a la BD (és una regla entre files):
-- ho valida el Main en desar tots els propietaris d'un immoble alhora, en una transacció.

ALTER TABLE inquilins ADD COLUMN email TEXT;
ALTER TABLE inquilins ADD COLUMN iban TEXT;
ALTER TABLE inmobles ADD COLUMN superficie_llocs_comuns NUMERIC;
ALTER TABLE inmobles ADD COLUMN percentatge_finca NUMERIC;

-- Taula de representants:
CREATE TABLE representants (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    nom              TEXT,
    cognoms          TEXT,
    nif              TEXT,
    telefon          TEXT,
    email            TEXT,
    iban             TEXT,
    afegit_el        TEXT NOT NULL DEFAULT (datetime('now')),
    ultima_mod       TEXT
);

CREATE TRIGGER representants_ultima_mod AFTER UPDATE ON representants
WHEN NEW.ultima_mod IS OLD.ultima_mod
BEGIN
    UPDATE representants SET ultima_mod = datetime('now') WHERE id = NEW.id;
END;

-- Taula de propietaris: mateixes dades que a inquilins.
CREATE TABLE propietaris (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    nom              TEXT,
    cognoms          TEXT,
    nif              TEXT,
    telefon_1        TEXT,
    ck_tel1_wassap   INTEGER CHECK (ck_tel1_wassap IN (0,1)),
    ck_tel1_bizum    INTEGER CHECK (ck_tel1_bizum IN (0,1)),
    email            TEXT,
    iban             TEXT,
    id_representant  INTEGER,
    afegit_el        TEXT,
    ultima_mod       TEXT,
    FOREIGN KEY (id_representant) REFERENCES representants(id)
);

CREATE TRIGGER propietaris_afegit_el AFTER INSERT ON propietaris
WHEN NEW.afegit_el IS NULL
BEGIN
    UPDATE propietaris SET afegit_el = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER propietaris_ultima_mod AFTER UPDATE ON propietaris
WHEN NEW.ultima_mod IS OLD.ultima_mod
BEGIN
    UPDATE propietaris SET ultima_mod = datetime('now') WHERE id = NEW.id;
END;

-- Els propietaris d'un immoble, amb el percentatge de cada un. Si s'elimina l'immoble, se'n van les files; un
-- propietari amb immobles no es pot eliminar (FK_VIOLADA).
CREATE TABLE immoble_propietaris (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    id_inmoble     INTEGER NOT NULL,
    id_propietari  INTEGER NOT NULL,
    percentatge    NUMERIC NOT NULL CHECK (percentatge > 0 AND percentatge <= 100),
    afegit_el      TEXT NOT NULL DEFAULT (datetime('now')),
    ultima_mod     TEXT,
    UNIQUE (id_inmoble, id_propietari),
    FOREIGN KEY (id_inmoble) REFERENCES inmobles(id) ON DELETE CASCADE,
    FOREIGN KEY (id_propietari) REFERENCES propietaris(id)
);

CREATE INDEX idx_immoble_propietaris_propietari ON immoble_propietaris (id_propietari);

CREATE TRIGGER immoble_propietaris_ultima_mod AFTER UPDATE ON immoble_propietaris
WHEN NEW.ultima_mod IS OLD.ultima_mod
BEGIN
    UPDATE immoble_propietaris SET ultima_mod = datetime('now') WHERE id = NEW.id;
END;