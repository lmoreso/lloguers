-- 014: número de referència del contracte (opcional i únic).
-- Només ADD COLUMN, sense CHECK ni DEFAULT: els contractes existents queden amb NULL. ADD COLUMN no admet UNIQUE, per
-- això la unicitat va en un índex a part. L'índex admet diversos NULL, però no diverses cadenes buides: el Main desa
-- sempre un valor buit com a NULL. El format (A-Z i 0-9, i la longitud) el validen el Main i el formulari.

ALTER TABLE contractes ADD COLUMN num_referencia TEXT;

CREATE UNIQUE INDEX idx_contractes_num_referencia ON contractes (num_referencia);
