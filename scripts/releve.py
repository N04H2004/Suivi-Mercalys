"""Transforme l'Excel produit par un cowork Mercalys en relevé pour l'app « Pilotage ».

  python3 -I releve.py valorisation "Historique valorisation - PDV XXXXX.xlsx" SORTIE [--tout]
  python3 -I releve.py nonvendus    "Stocks non vendus 6 mois - PDV XXXXX.xlsx" SORTIE
  python3 -I releve.py marge        "Marge théorique 12 mois - PDV XXXXX.xlsx"  SORTIE

Écrit SORTIE/releves_<suivi>/<AAAA-MM-JJ>.json, à envoyer à l'app avec envoyer.py. --tout : tous les jours de l'historique, pas
seulement le dernier. Le script lit les classeurs et ne les modifie jamais.
"""
import datetime as D
import json
import os
import re
import sys

from openpyxl import load_workbook

NB_ARTICLES = 100  # lignes gardées dans la liste « Articles à traiter »


def arret(texte):
    sys.exit("ERREUR : " + texte)


def feuille(classeur, nom):
    if nom not in classeur.sheetnames:
        arret(f"onglet « {nom} » absent, ce n'est pas le bon classeur")
    return classeur[nom]


def table(ws, ligne_titres=1):
    """Lignes d'un onglet sous forme de dictionnaires, titres en clés."""
    lignes = ws.iter_rows(min_row=ligne_titres, values_only=True)
    titres = next(lignes, ())
    return [dict(zip(titres, l)) for l in lignes if any(v is not None for v in l)]


def colonnes(lignes, noms):
    if not lignes:
        arret("aucune donnée dans le classeur")
    absents = [n for n in noms if n not in lignes[0]]
    if absents:
        arret("colonnes absentes : " + ", ".join(absents))


def nombre(ws, case):
    v = ws[case].value
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        arret(f"{ws.title}!{case} n'est pas un nombre : recalculer le classeur avant de le convertir")
    return v


def jour_fr(texte):
    j, m, a = texte.split("/")
    return D.date(int(a), int(m), int(j))


def moins_mois(jour, n):
    """Même jour n mois plus tôt, ramené à la fin du mois si besoin."""
    a, m = divmod(jour.year * 12 + jour.month - 1 - n, 12)
    fin = (D.date(a + (m == 11), (m + 1) % 12 + 1, 1) - D.timedelta(days=1)).day
    return D.date(a, m + 1, min(jour.day, fin))


def valorisation(wb, tout=False):
    act, ray = "Activité", "Rayon"
    nb, v, vente, marge = ("Articles stock > 0", "Valeur achat HT positifs (€)",
                           "Valeur vente TTC positifs (€)", "Marge HT positifs (€)")
    nn, nv = "Articles stock négatif", "Valeur achat HT négatifs (€)"
    lignes = table(feuille(wb, "Données"))
    colonnes(lignes, ["Date", "Heure", act, ray, nb, v, vente, marge, nn, nv])
    jours = {}
    for l in lignes:
        jours.setdefault(l["Date"].date(), []).append(l)
    for jour in sorted(jours) if tout else [max(jours)]:
        t = jours[jour]
        som = lambda c, ls=t: round(sum(l[c] or 0 for l in ls), 2)
        rayons = []
        for r in sorted({l[ray] for l in t}):
            ls = [l for l in t if l[ray] == r]
            rayons.append({"r": r, "v": som(v, ls), "nb": som(nb, ls), "nn": som(nn, ls), "nv": som(nv, ls)})
        yield jour, {
            "heure": str(t[0]["Heure"] or "")[:5], "valeur": som(v),
            "hors70": som(v, [l for l in t if not str(l[act]).startswith("70")]),
            "vente": som(vente), "marge": som(marge), "articles": som(nb),
            "negNb": som(nn), "negVal": som(nv), "rayons": rayons}


def nonvendus(wb):
    entete = str(feuille(wb, "Synthèse")["A2"].value or "")
    dates = re.findall(r"\d{2}/\d{2}/\d{4}", entete)
    if len(dates) != 2:
        arret("période introuvable dans Synthèse!A2")
    jour = jour_fr(dates[1])
    lignes = table(feuille(wb, "Liste"))
    va, liv, four = "Valeur achat (€)", "Date dernière livraison", "Type fournisseur"
    colonnes(lignes, ["ITM8", "Libellé", "Stock théorique", va, liv, four])
    ages = [{"n": n, "base": 0, "direct": 0, "nb": 0} for n in
            ("Moins d’un mois", "1 à 3 mois", "3 à 6 mois", "6 à 12 mois", "Plus d’un an", "Aucune trace")]
    seuils = [moins_mois(jour, n) for n in (1, 3, 6, 12)]
    liste = []
    for l in lignes:
        d = l[liv].date() if l[liv] else None
        t = "direct" if l[four] == "Fournisseur direct" else "base"
        a = ages[5 if d is None else next((i for i, s in enumerate(seuils) if d >= s), 4)]
        a[t] += l[va] or 0
        a["nb"] += 1
        liste.append({"itm": str(l["ITM8"]), "lib": l["Libellé"], "liv": d and d.isoformat(),
                      "st": l["Stock théorique"], "t": t, "v": round(l[va] or 0, 2)})
    base, direct = (round(sum(a[t] for a in ages), 2) for t in ("base", "direct"))
    for a in ages:
        a["base"], a["direct"] = round(a["base"], 2), round(a["direct"], 2)
    liste.sort(key=lambda x: -x["v"])
    yield jour, {"valeur": round(base + direct, 2), "base": base, "direct": direct, "articles": len(liste),
                 "top50": round(sum(x["v"] for x in liste[:50]), 2), "ages": ages, "liste": liste[:NB_ARTICLES]}


def depuis_janvier(ws, debut12, fin12):
    """Marge théorique à date : du 1er janvier à la fin des 12 mois. part : durée rapportée aux 12 mois."""
    dates = [jour_fr(d) for d in re.findall(r"\d{2}/\d{2}/\d{4}", str(ws["A2"].value or ""))]
    if dates != [D.date(fin12.year, 1, 1), fin12]:
        arret("l'onglet À date doit aller du 1er janvier à la fin des 12 mois")
    rayons = []
    for i in range(5, ws.max_row + 1):
        if ws[f"A{i}"].value in (None, "Total"):
            break
        rayons.append({"r": ws[f"A{i}"].value, "ca": round(nombre(ws, f"B{i}"), 2), "real": round(nombre(ws, f"C{i}"), 2)})
    ca, total = (round(sum(r[c] for r in rayons), 2) for c in ("ca", "real"))
    if ca <= 0:
        arret("aucune vente dans l'onglet À date")
    jours = (dates[1] - dates[0]).days + 1
    return {"du": str(dates[0]), "au": str(dates[1]), "jours": jours, "part": round(jours / ((fin12 - debut12).days + 1), 6),
            "marge": total, "ca": ca, "rayons": rayons}


def marge(wb):
    s, p = feuille(wb, "Synthèse"), feuille(wb, "Point de surbine")
    if "Par rayon" not in wb.sheetnames:
        arret("version rapide du classeur : l'app a besoin du livrable complet")
    dates = re.findall(r"\d{2}/\d{2}/\d{4}", str(s["A2"].value or ""))
    if len(dates) != 3:
        arret("dates introuvables dans Synthèse!A2")
    rayons = []
    for i in range(5, wb["Par rayon"].max_row + 1):
        nom = wb["Par rayon"][f"A{i}"].value
        if nom in (None, "Total"):
            break
        ca, real, theo, cat = (round(nombre(wb["Par rayon"], f"{c}{i}"), 2) for c in "BCFH")
        rayons.append({"r": nom, "ca": ca, "real": real, "theo": theo, "cat": cat})
    if not rayons:
        arret("aucun rayon dans l'onglet Par rayon")
    a_date = depuis_janvier(feuille(wb, "À date"), jour_fr(dates[0]), jour_fr(dates[1]))
    yield jour_fr(dates[2]), {
        "periode": f"{dates[0]} au {dates[1]}",
        "valeur": round(a_date["marge"] / a_date["ca"] * 100, 4), "aDate": a_date,
        "theorique": round(nombre(s, "B7") * 100, 4),
        "margeRealisee": round(nombre(s, "C5"), 2), "margeTheorique": round(nombre(s, "B5"), 2),
        "ca": round(nombre(s, "C6"), 2), "servie": round(nombre(p, "B6") * 100, 4),
        "indice": nombre(p, "B7"), "point": round(nombre(p, "B10"), 6),
        "pointEuros": round(nombre(p, "B11"), 2), "rayons": rayons}


SUIVIS = {"valorisation": valorisation, "nonvendus": nonvendus, "marge": marge}


def main(args):
    tout = "--tout" in args
    args = [a for a in args if a != "--tout"]
    if len(args) != 3 or args[0] not in SUIVIS or (tout and args[0] != "valorisation"):
        sys.exit(__doc__)
    suivi, source, sortie = args
    wb = load_workbook(source, data_only=True)
    dossier = os.path.join(sortie, "releves_" + suivi)
    os.makedirs(dossier, exist_ok=True)
    for jour, releve in SUIVIS[suivi](wb, **({"tout": True} if tout else {})):
        if not releve["valeur"] > 0:
            arret(f"valeur nulle ou négative le {jour:%d/%m/%Y}, relevé non converti")
        chemin = os.path.join(dossier, f"{jour}.json")
        with open(chemin, "w", encoding="utf-8") as f:
            json.dump({"date": str(jour), **releve}, f, ensure_ascii=False)
        print(f"OK {chemin} | valeur {releve['valeur']}")


if __name__ == "__main__":
    main(sys.argv[1:])
