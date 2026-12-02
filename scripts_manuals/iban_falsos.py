#!/usr/bin/env python3
"""Posa un IBAN espanyol FALS (però amb dígits de control correctes) a tots els registres.

Ús:
  python3 iban_falsos.py RUTA_BD TAULA           # només mostra què faria (no escriu res)
  python3 iban_falsos.py RUTA_BD TAULA --aplicar  # fa els canvis

Els IBAN porten sequències repetides (1234..., 1111..., 2222...) perquè es vegi a
simple vista que són de prova. Es desen sense espais i en majúscules, com fa l'app.
"""
import sqlite3
import sys

PATRONS = [
    "1234" "1234" "12" "1234567890",
    "1111" "1111" "11" "1111111111",
    "2222" "2222" "22" "2222222222",
    "9876" "5432" "10" "9876543210",
    "0123" "4567" "89" "0123456789",
]


def iban_es(bban: str) -> str:
    # Dígits de control (ISO 13616): mod 97 de BBAN + "ES00" amb les lletres convertides.
    llarg = bban + "142800"  # E=14, S=28, i "00"
    dc = 98 - int(llarg) % 97
    return f"ES{dc:02d}{bban}"


def valid(iban: str) -> bool:
    mogut = iban[4:] + iban[:4]
    return int("".join(str(int(c, 36)) for c in mogut)) % 97 == 1


if len(sys.argv) < 3:
    sys.exit(__doc__)

ruta = sys.argv[1]
taula = sys.argv[2]
aplicar = "--aplicar" in sys.argv[3:]
con = sqlite3.connect(ruta)
columnes = {c[1] for c in con.execute(f'PRAGMA table_info("{taula}")')}
if "iban" not in columnes:
    sys.exit(f"La taula {taula} no té la columna iban.")

files = con.execute(f"SELECT id, nom, cognoms, iban FROM {taula} ORDER BY id").fetchall()
for i, (id_, nom, cognoms, anterior) in enumerate(files):
    iban = iban_es(PATRONS[i % len(PATRONS)])
    assert valid(iban), iban
    print(f"#{id_} {nom or ''} {cognoms or ''}: {anterior!r} -> {iban}")
    if aplicar:
        con.execute(f"UPDATE {taula} SET iban = ? WHERE id = ?", (iban, id_))

if aplicar:
    con.commit()
    print(f"Fet: {len(files)} registres de la taula {taula} actualitzat(s).")
else:
    print(f"Simulació: {len(files)} registres de la taula {taula} canviarien. Afegeix --aplicar per fer-ho.")
con.close()
