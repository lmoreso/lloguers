-- 013: comentari dels propietaris, i comentari i text de representació de cada relació propietari-representant.
-- Només ADD COLUMN, sense CHECK ni DEFAULT: les files existents queden amb NULL. Les validacions són al Main.
-- representacio_text és el text que es proposa al contracte quan signa aquest representant; el que mana és el text
-- desat al contracte (contractes.representacio_text).

ALTER TABLE propietaris ADD COLUMN comentari TEXT;
ALTER TABLE propietari_representants ADD COLUMN comentari TEXT;
ALTER TABLE propietari_representants ADD COLUMN representacio_text TEXT;
