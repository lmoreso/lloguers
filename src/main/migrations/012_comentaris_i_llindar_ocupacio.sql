-- 012: comentari d'immobles, inquilins i representants, i llindar d'ocupació de la cèdula d'habitabilitat.
-- Només AFEGEIX columnes (ADD COLUMN): no toca cap dada ni reconstrueix cap taula. Les files existents queden amb NULL.
-- Sense CHECK ni DEFAULT, com la resta d'ADD COLUMN: les regles són al Main i al formulari.
-- ced_hab_llindar_ocupacio és el nombre màxim de persones que admet la cèdula (enter >= 1, o NULL).

ALTER TABLE inmobles ADD COLUMN comentari TEXT;
ALTER TABLE inmobles ADD COLUMN ced_hab_llindar_ocupacio INTEGER;

ALTER TABLE inquilins ADD COLUMN comentari TEXT;

ALTER TABLE representants ADD COLUMN comentari TEXT;
