"""Données et clé entièrement fictives."""
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

SCRIPT = os.path.join(os.path.dirname(__file__), "..", "scripts", "envoyer.py")
CLE = "pm_" + "a" * 32


class Envoyer(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dossier, recus = tmp.name, []

        class Serveur(BaseHTTPRequestHandler):
            def do_POST(self):
                corps = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                bon = self.headers["Authorization"] == "Bearer " + CLE
                if bon:
                    recus.append(corps["releve"]["date"])
                self.send_response(200 if bon else 401)
                self.end_headers()
                self.wfile.write(json.dumps(corps["releve"] if bon else {"erreur": "Clé refusée"}).encode())

            def log_message(self, *a):
                pass

        self.recus = recus
        serveur = HTTPServer(("localhost", 0), Serveur)
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        self.addCleanup(serveur.server_close)
        self.addCleanup(serveur.shutdown)
        self.url = f"http://localhost:{serveur.server_port}"
        self.releves = os.path.join(self.dossier, "releves")
        os.mkdir(self.releves)
        for j in range(1, 13):
            with open(os.path.join(self.releves, f"2030-01-{j:02}.json"), "w") as f:
                json.dump({"date": f"2030-01-{j:02}", "valeur": j}, f)

    def lance(self, cle):
        chemin = os.path.join(self.dossier, "cle.txt")
        with open(chemin, "wb") as f:
            f.write(cle)
        env = {k: v for k, v in os.environ.items() if not k.lower().endswith("_proxy")}
        r = subprocess.run([sys.executable, "-I", SCRIPT, self.url, "valorisation", chemin, self.releves],
                           capture_output=True, text=True, env=env)
        self.assertNotIn("pm_a", r.stdout + r.stderr)
        return r

    def test_dix_derniers_jours_avec_un_fichier_du_bloc_notes(self):
        r = self.lance(b"\xef\xbb\xbf" + CLE.encode() + b"\r\n")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.recus, [f"2030-01-{j:02}" for j in range(3, 13)])

    def test_cle_refusee(self):
        r = self.lance(CLE.replace("a", "b").encode())
        self.assertEqual(r.returncode, 1)
        self.assertIn("ERREUR valorisation 2030-01-12 | HTTP 401", r.stdout)

    def test_fichier_sans_cle(self):
        self.assertIn("ne contient pas une clé valable", self.lance(b"pm_").stderr)
        self.assertEqual(self.recus, [])


if __name__ == "__main__":
    unittest.main()
