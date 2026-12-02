#!/usr/bin/env python3
"""Assigna els propietaris que ja existeixen als immobles: ~60 % amb 1, la resta amb 2 i un amb 3.
No crea ni esborra cap propietari: només llegeix els id de la taula propietaris i
escriu a immoble_propietaris.

Ús:
  python3 propietaris_prova.py RUTA_BD                      # simulació (no escriu res)
  python3 propietaris_prova.py RUTA_BD --aplicar            # fa els canvis
  python3 propietaris_prova.py RUTA_BD --aplicar --buidar   # abans buida immoble_propietaris

Sense --buidar, els immobles que ja tenen propietaris es deixen com estan.
Els percentatges de cada immoble sumen exactament 100.
"""
import random
import sqlite3
import sys

REPARTIMENTS_2 = [(50, 50), (60, 40), (70, 30), (75, 25)]
REPARTIMENT_3 = (50, 30, 20)

if len(sys.argv) < 2:
    sys.exit(__doc__)
ruta = sys.argv[1]
aplicar = "--aplicar" in sys.argv[2:]
buidar = "--buidar" in sys.argv[2:]

con = sqlite3.connect(ruta)
con.execute("PRAGMA foreign_keys = ON")

taules = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
for t in ("inmobles", "propietaris", "immoble_propietaris"):
    if t not in taules:
        sys.exit(f"Falta la taula {t}.")

ids_prop = [r[0] for r in con.execute("SELECT id FROM propietaris ORDER BY id")]
if len(ids_prop) < 3:
    sys.exit(f"Calen almenys 3 propietaris (n'hi ha {len(ids_prop)}) per poder fer un immoble amb 3.")

immobles = [r[0] for r in con.execute("SELECT id FROM inmobles ORDER BY id")]
ja = set() if buidar else {r[0] for r in con.execute("SELECT DISTINCT id_inmoble FROM immoble_propietaris")}
pendents = [i for i in immobles if i not in ja]
if not pendents:
    sys.exit("No hi ha immobles on assignar propietaris.")

rnd = random.Random(42)
n = len(pendents)
quants = [1] * n
ordre = list(range(n))
rnd.shuffle(ordre)
quants[ordre[0]] = 3
for k in ordre[1 : 1 + max(0, round(n * 0.4) - 1)]:
    quants[k] = 2

if aplicar and buidar:
    con.execute("DELETE FROM immoble_propietaris")

for idx, id_imm in enumerate(pendents):
    q = quants[idx]
    triats = rnd.sample(ids_prop, q)
    pct = (100,) if q == 1 else REPARTIMENT_3 if q == 3 else rnd.choice(REPARTIMENTS_2)
    assert sum(pct) == 100
    print(f"Immoble #{id_imm}: " + ", ".join(f"{p}% (propietari {t})" for t, p in zip(triats, pct)))
    if aplicar:
        for t, p in zip(triats, pct):
            con.execute(
                "INSERT INTO immoble_propietaris (id_inmoble, id_propietari, percentatge) VALUES (?, ?, ?)",
                (id_imm, t, p),
            )

if aplicar:
    con.commit()
    print(f"Fet: {n} immoble(s) amb propietaris.")
else:
    print(f"Simulació ({n} immobles; amb 1: {quants.count(1)}, amb 2: {quants.count(2)}, amb 3: {quants.count(3)}). Afegeix --aplicar.")
con.close()
