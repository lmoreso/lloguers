#!/usr/bin/env python3
"""Substitueix TOTS els NIF/NIE/CIF d'una BD DE PROVES per valors vàlids, únics i
clarament de broma (11111111H, 22222222J, X1111111L...). NO el facis servir amb la BD real.

Ús:
  python3 nif_broma.py /ruta/lloguers.sqlite            # només mostra què faria
  python3 nif_broma.py /ruta/lloguers.sqlite --aplicar  # fa una còpia i ho aplica

Taules: inquilins, propietaris, representants (columna nif). Els NIF buits no es toquen.
Es conserva el tipus: NIF -> NIF; NIE -> NIE (mateixa lletra inicial); CIF -> CIF (mateixa
lletra inicial); qualsevol altra cosa -> NIF. Tots els valors nous són vàlids i no es repeteixen.
"""
import sqlite3, sys, time

LLETRES = "TRWAGMYFPDXBNJZSQVHLCKE"
TAULES = ("inquilins", "propietaris", "representants")


def xifres(t):
    return len(t) > 0 and all(c in "0123456789" for c in t)


def neteja(v):
    return "".join(c for c in v if c not in " .-_/").upper()


def tipus(v):
    if len(v) == 9 and xifres(v[:8]):
        return "NIF", ""
    if len(v) == 9 and v[0] in "XYZ" and xifres(v[1:8]):
        return "NIE", v[0]
    if len(v) == 9 and v[0] in "ABCDEFGHJNPQRSUVW" and xifres(v[1:8]):
        return "CIF", v[0]
    return "NIF", ""


def patrons(n):
    """Generador de cadenes de n xifres 'de broma', sense repeticions."""
    vist = set()
    def dona(s):
        if s not in vist:
            vist.add(s)
            return s
    for d in "1234567890":
        s = dona(d * n)
        if s: yield s
    base = "1234567890" * 3
    for s in (base[:n], base[:n][::-1]):
        s = dona(s)
        if s: yield s
    for a in "1234567890":
        for b in "1234567890":
            if a != b:
                s = dona((a + b) * n)[:n] if False else dona(((a + b) * n)[:n])
                if s: yield s
    for a in "1234567890":
        for b in "1234567890":
            if a != b:
                m = n // 2
                s = dona((a * m + b * (n - m)))
                if s: yield s
    for k in range(10 ** n):
        s = dona(str(k).zfill(n))
        if s: yield s


def control_cif(ini, set7):
    tot = 0
    for i, c in enumerate(set7):
        x = int(c)
        if i % 2 == 0:
            y = x * 2
            tot += y // 10 + y % 10
        else:
            tot += x
    dig = (10 - tot % 10) % 10
    return "JABCDEFGHI"[dig] if ini in "PQRSNW" else str(dig)


def construeix(tip, ini, cos):
    if tip == "NIF":
        return cos + LLETRES[int(cos) % 23]
    if tip == "NIE":
        return ini + cos + LLETRES[int(str("XYZ".index(ini)) + cos) % 23]
    return ini + cos + control_cif(ini, cos)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    aplicar = "--aplicar" in sys.argv
    if len(args) != 1:
        print(__doc__); sys.exit(1)
    ruta = args[0]
    con = sqlite3.connect(ruta)
    files = []
    for t in TAULES:
        for id_, nif in con.execute(
            f"SELECT id, nif FROM {t} WHERE nif IS NOT NULL AND trim(nif) <> '' ORDER BY id"
        ).fetchall():
            files.append((t, id_, nif))
    print(f"BD: {ruta}\nMODE: {'APLICAR' if aplicar else 'NOMÉS MOSTRAR'}\nFiles amb NIF: {len(files)}")

    gens = {8: patrons(8), 7: patrons(7)}
    usats, canvis = set(), []
    for t, id_, antic in files:
        tip, ini = tipus(neteja(antic))
        mida = 8 if tip == "NIF" else 7
        while True:
            try:
                cos = next(gens[mida])
            except StopIteration:
                sys.exit("S'han acabat els patrons.")
            nou = construeix(tip, ini, cos)
            if nou not in usats:
                usats.add(nou)
                break
        canvis.append((t, id_, antic, nou))

    for t, id_, antic, nou in canvis[:40]:
        print(f"  {t} #{id_}: {antic!r} -> {nou}")
    if len(canvis) > 40:
        print(f"  ... i {len(canvis) - 40} més")
    if not aplicar:
        print("\nRes canviat. Afegeix --aplicar per aplicar-ho."); return
    copia = f"{ruta}.abans_nif_{time.strftime('%Y%m%d_%H%M%S')}"
    d = sqlite3.connect(copia); con.backup(d); d.close()
    print(f"\nCòpia feta: {copia}")
    with con:
        for t, id_, _a, nou in canvis:
            con.execute(f"UPDATE {t} SET nif = ? WHERE id = ?", (nou, id_))
    print(f"{len(canvis)} NIF substituïts.")


if __name__ == "__main__":
    main()
