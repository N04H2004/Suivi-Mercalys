"""Envoie des relevés à la web app Pilotage magasin.

  python3 -I envoyer.py https://<app>.vercel.app <suivi> FICHIER [FICHIER...]

FICHIER : un relevé écrit par releve.py, ou un export de la base de l'artefact
(un document JSON par ligne, avec le relevé dans « data »).
La clé des coworks est lue dans la variable CLE_PILOTAGE. Dans une session Claude dans le cloud,
elle est ajoutée par le réseau : laisser la variable vide.
"""
import json
import os
import sys
import urllib.error
import urllib.request


def releves(chemin):
    with open(chemin, encoding="utf-8") as f:
        for ligne in f:
            if ligne.strip():
                d = json.loads(ligne)
                yield d["data"] if "data" in d else d


def main(args):
    if len(args) < 3 or not args[0].startswith(("https://", "http://localhost")):
        sys.exit(__doc__)
    url, suivi, fichiers = args[0].rstrip("/") + "/api?a=releve", args[1], args[2:]
    echecs = 0
    for r in (r for f in fichiers for r in releves(f)):
        req = urllib.request.Request(url, json.dumps({"suivi": suivi, "releve": r}).encode(), {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + (os.environ.get("CLE_PILOTAGE") or "pm_ajoutee-par-le-reseau")})
        try:
            with urllib.request.urlopen(req, timeout=30) as rep:
                recu = json.load(rep)
            if (recu["date"], recu["valeur"]) != (r["date"], r["valeur"]):
                raise ValueError(f"réponse inattendue : {recu}")
            print("OK", suivi, recu["date"], "| valeur", recu["valeur"], "(déjà présent)" if recu.get("inchange") else "(nouveau)")
        except urllib.error.HTTPError as e:
            echecs += 1
            print("ERREUR", suivi, r.get("date"), "| HTTP", e.code, e.read().decode(errors="replace")[:300])
        except (OSError, ValueError) as e:
            echecs += 1
            print("ERREUR", suivi, r.get("date"), "|", e)
    sys.exit(1 if echecs else 0)


if __name__ == "__main__":
    main(sys.argv[1:])
