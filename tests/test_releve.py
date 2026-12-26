"""Données entièrement fictives."""
import datetime as D
import json
import os
import subprocess
import sys
import tempfile
import unittest

from openpyxl import Workbook

SCRIPT = os.path.join(os.path.dirname(__file__), "..", "scripts", "releve.py")


class Releve(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

    def lance(self, suivi, onglets, *options):
        wb = Workbook()
        wb.remove(wb.active)
        for nom, lignes in onglets.items():
            ws = wb.create_sheet(nom)
            for l in lignes:
                ws.append(l)
        source = os.path.join(self.tmp.name, "source.xlsx")
        wb.save(source)
        r = subprocess.run([sys.executable, "-I", SCRIPT, suivi, source, self.tmp.name, *options],
                           capture_output=True, text=True)
        dossier = os.path.join(self.tmp.name, "releves_" + suivi)
        docs = {}
        for f in sorted(os.listdir(dossier)) if os.path.isdir(dossier) else []:
            with open(os.path.join(dossier, f), encoding="utf-8") as h:
                docs[f[:-5]] = json.load(h)
        return r, docs

    HISTO = [["Date", "Heure", "Activité", "Rayon", "Famille", "Articles stock > 0", "Valeur achat HT positifs (€)",
              "Valeur vente TTC positifs (€)", "Marge HT positifs (€)", "Articles stock négatif",
              "Valeur achat HT négatifs (€)"],
             [D.datetime(2026, 1, 1), "14:00", "40 - A", "40 46 - L", "f1", 1, 10, 20, 5, 0, 0],
             [D.datetime(2026, 1, 2), "14:05", "40 - A", "40 46 - L", "f1", 2, 10.5, 20, 5, 1, -3],
             [D.datetime(2026, 1, 2), "14:05", "40 - A", "40 46 - L", "f2", 1, 4.5, 9, 2, 0, 0],
             [D.datetime(2026, 1, 2), "14:05", "70 - N", "70 70 - N", "f3", 1, 1, 2, 1, 0, 0]]

    def test_valorisation_dernier_jour(self):
        _, docs = self.lance("valorisation", {"Données": self.HISTO})
        self.assertEqual(list(docs), ["2026-01-02"])
        d = docs["2026-01-02"]
        self.assertEqual((d["valeur"], d["hors70"], d["articles"], d["negVal"], d["heure"]), (16, 15, 4, -3, "14:05"))
        self.assertEqual(d["rayons"][0], {"r": "40 46 - L", "v": 15, "nb": 3, "nn": 1, "nv": -3})

    def test_valorisation_tout(self):
        _, docs = self.lance("valorisation", {"Données": self.HISTO}, "--tout")
        self.assertEqual(list(docs), ["2026-01-01", "2026-01-02"])

    def test_nonvendus(self):
        titres = ["ITM8", "Libellé", "Stock théorique", "Valeur achat (€)", "Date dernière livraison", "Type fournisseur"]
        base, direct = "Fournisseur base", "Fournisseur direct"
        _, docs = self.lance("nonvendus", {
            "Synthèse": [["t"], ["du 31/08/2025 au 31/03/2026"]],
            "Liste": [titres, ["0000020000001", "A", 1, 5, D.datetime(2026, 2, 28), base],
                      ["0000020000002", "B", 1, 7, D.datetime(2026, 2, 27), base],
                      ["0000099000003", "C", 1, 9, None, direct]]})
        d = docs["2026-03-31"]
        self.assertEqual([a["nb"] for a in d["ages"]], [1, 1, 0, 0, 0, 1])
        self.assertEqual((d["valeur"], d["base"], d["direct"]), (21, 12, 9))
        self.assertEqual([a["lib"] for a in d["liste"]], ["C", "B", "A"])

    def marge(self, taux):
        vide = [None]
        return {"Synthèse": [vide, ["Ventes nettes du 01/01/2025 au 31/12/2025, prix au 02/01/2026."], vide, vide,
                             ["Marge", 260, 250], ["CA", 1000, 1000], ["Taux", 0.26, taux]],
                "Point de surbine": [vide] * 4 + [["r", 0.25], ["s", 0.2], ["i", 110], ["e", 5], ["p", 10],
                                                  ["v", 0.5], ["eur", 5]],
                "Par rayon": [vide] * 4 + [["40 46 - L", 1000, 250, 0, 0, 260], ["Total", 1000, 250, 0, 0, 260]]}

    def test_marge(self):
        _, docs = self.lance("marge", self.marge(0.25))
        d = docs["2026-01-02"]
        self.assertEqual((d["valeur"], d["servie"], d["indice"], d["point"]), (25, 20, 110, 0.5))
        self.assertEqual(d["rayons"], [{"r": "40 46 - L", "ca": 1000, "real": 250, "theo": 260}])

    def test_marge_non_recalculee(self):
        r, docs = self.lance("marge", self.marge("=C5/C6"))
        self.assertIn("recalculer", r.stderr)
        self.assertEqual((r.returncode, docs), (1, {}))


if __name__ == "__main__":
    unittest.main()
