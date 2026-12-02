#!/usr/bin/env python3
"""Passa a majúscules nom i cognoms a totes les taules que tinguin aquestes columnes.

Ús:
  python3 majuscules_noms.py RUTA_BD            # només mostra què canviaria (no escriu res)
  python3 majuscules_noms.py RUTA_BD --aplicar  # fa els canvis

Fa servir Python (str.upper) perquè UPPER() de SQLite només tracta les lletres ASCII
i deixaria 'josé' com a 'JOSé'.
"""
import sqlite3
import sys

if len(sys.argv) < 2:
    sys.exit(__doc__)

ruta = sys.argv[1]
aplicar = "--aplicar" in sys.argv[2:]
con = sqlite3.connect(ruta)
con.execute("PRAGMA foreign_keys = ON")

taules = [
    f[0]
    for f in con.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    )
]
total = 0
for taula in taules:
    columnes = {c[1] for c in con.execute(f'PRAGMA table_info("{taula}")')}
    camps = [c for c in ("nom", "cognoms") if c in columnes]
    if "nom" not in camps or "cognoms" not in camps:
        continue
    canvis = 0
    for id_, nom, cognoms in con.execute(f'SELECT id, nom, cognoms FROM "{taula}"').fetchall():
        nou_nom = nom.upper() if isinstance(nom, str) else nom
        nou_cog = cognoms.upper() if isinstance(cognoms, str) else cognoms
        if (nou_nom, nou_cog) == (nom, cognoms):
            continue
        canvis += 1
        print(f"{taula} #{id_}: {nom!r} {cognoms!r} -> {nou_nom!r} {nou_cog!r}")
        if aplicar:
            con.execute(f'UPDATE "{taula}" SET nom = ?, cognoms = ? WHERE id = ?', (nou_nom, nou_cog, id_))
    print(f"== {taula}: {canvis} fila(es) a canviar")
    total += canvis

if aplicar:
    con.commit()
    print(f"Fet: {total} fila(es) actualitzada(es).")
else:
    print(f"Simulació: {total} fila(es) canviarien. Afegeix --aplicar per fer-ho.")
con.close()
