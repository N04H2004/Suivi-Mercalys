"""Envoie des relevés à la web app Pilotage magasin.

  python3 -I envoyer.py https://<app>.vercel.app <suivi> FICHIER_CLE RELEVES

FICHIER_CLE : fichier texte contenant seulement la clé des coworks. Elle n'est jamais affichée.
RELEVES : un relevé écrit par releve.py, ou son dossier releves_<suivi> (les 10 derniers jours sont
envoyés, ce qui rattrape un envoi manqué ; un relevé déjà présent est sans effet).
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request


def arret(texte):
    sys.exit("ERREUR : " + texte)


def lis_cle(chemin):
    try:
        with open(chemin, encoding="utf-8-sig") as f:
            cle = f.read().strip()
    except (OSError, ValueError):
        arret("fichier de la clé introuvable ou illisible")
    if not re.fullmatch(r"pm_[A-Za-z0-9_-]{20,}", cle):
        arret("le fichier de la clé ne contient pas une clé valable (elle commence par pm_)")
    return cle


def releves(chemin):
    if os.path.isdir(chemin):
        fichiers = [os.path.join(chemin, n) for n in sorted(os.listdir(chemin)) if n.endswith(".json")][-10:]
    else:
        fichiers = [chemin]
    if not fichiers:
        arret("aucun relevé à envoyer")
    for fichier in fichiers:
        with open(fichier, encoding="utf-8") as f:
            yield json.load(f)


def main(args):
    if len(args) != 4 or not args[0].startswith(("https://", "http://localhost")):
        sys.exit(__doc__)
    url, suivi, cle = args[0].rstrip("/") + "/api?a=releve", args[1], lis_cle(args[2])
    echecs = 0
    for r in releves(args[3]):
        req = urllib.request.Request(url, json.dumps({"suivi": suivi, "releve": r}).encode(), {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + cle})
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
