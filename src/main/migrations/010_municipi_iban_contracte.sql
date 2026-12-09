-- 010: municipi de propietaris i representants, i IBAN de l'arrendador del contracte.
-- Només AFEGEIX columnes (ADD COLUMN): no toca cap dada ni reconstrueix cap taula. Les files existents queden amb NULL.
-- Sense CHECK ni DEFAULT, com la resta d'ADD COLUMN: les regles són al Main i al formulari.
-- iban_arrendador és una CÒPIA (text, normalitzat: sense espais i en majúscules) de l'IBAN d'un dels propietaris de
-- l'immoble, no una clau forana: si el propietari canvia d'IBAN, el contracte conserva el que s'hi va desar.
-- Cap trigger ni vista nova: els triggers d'ultima_mod existents ja cobreixen les files.

ALTER TABLE propietaris ADD COLUMN municipi TEXT;
ALTER TABLE representants ADD COLUMN municipi TEXT;

ALTER TABLE contractes ADD COLUMN iban_arrendador TEXT;
