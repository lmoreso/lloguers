-- 009: tractament (Sr. / Sra.) de les persones, domicili de propietaris i representants, i signants del contracte.
-- Només AFEGEIX columnes (ADD COLUMN): no toca cap dada ni reconstrueix cap taula. Les files existents queden amb NULL.
-- Sense CHECK, com la resta d'ADD COLUMN: el tractament ('sr', 'sra' o NULL) el validen el Main i el formulari.
-- Les claus foranes dels signants no porten DEFAULT (amb foreign_keys = ON, una columna REFERENCES afegida ha de
-- tenir NULL per defecte) ni ON DELETE: un propietari o un representant signant d'un contracte no es pot eliminar
-- (FK_VIOLADA). Cap trigger ni vista nova: els triggers d'ultima_mod existents ja cobreixen les files.

ALTER TABLE inquilins ADD COLUMN tractament TEXT;
ALTER TABLE propietaris ADD COLUMN tractament TEXT;
ALTER TABLE representants ADD COLUMN tractament TEXT;

ALTER TABLE propietaris ADD COLUMN domicili TEXT;
ALTER TABLE representants ADD COLUMN domicili TEXT;

ALTER TABLE contractes ADD COLUMN signant_propietari INTEGER REFERENCES propietaris(id);
ALTER TABLE contractes ADD COLUMN signant_representant INTEGER REFERENCES representants(id);
ALTER TABLE contractes ADD COLUMN representacio_text TEXT;
