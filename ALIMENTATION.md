# Du cowork à l'artefact Pilotage magasin

À suivre par un cowork **après** avoir terminé son Excel et ses contrôles. Rien ici ne touche à Mercalys.

## 1. Convertir l'Excel

Dans le dossier de travail, avec `releve.py` (dossier `scripts` de ce dépôt) :

| Cowork | Commande |
|---|---|
| Valorisation du stock | `python3 -I releve.py valorisation "Historique valorisation - PDV <n°>.xlsx" sortie` |
| Stocks non vendus | `python3 -I releve.py nonvendus "Stocks non vendus 6 mois - PDV <n°>.xlsx" sortie` |
| Marge et surbine | `python3 -I releve.py marge "Marge théorique 12 mois - PDV <n°>.xlsx" sortie` |

- Valorisation : partir de l'**historique**, pas du classeur du jour. Ajouter `--tout` pour reprendre
  tous les jours passés.
- Marge : le classeur doit être complet et recalculé, sinon le script s'arrête.
- Si le script affiche `ERREUR`, ne rien enregistrer et rapporter le message. Ne jamais corriger ni
  estimer un chiffre à la main.

## 2. Enregistrer dans l'app

1. Retrouver l'artefact Claude « Pilotage magasin » dans la liste des artefacts de la personne.
2. Écrire chaque fichier `sortie/releves_<suivi>/<AAAA-MM-JJ>.json` dans la base de l'artefact, sous
   le chemin `releves_<suivi>/<AAAA-MM-JJ>`, en remplaçant le document entier (`set`).
3. Si un relevé existe déjà à cette date, le lire d'abord et donner sa version : il est remplacé.
4. Ne toucher à aucun autre document, surtout pas `traites` (les articles cochés) ni les autres jours.
   Ne pas republier la page.

## 3. Vérifier

Relire le document écrit : `date` et `valeur` doivent être ceux affichés par le script. Le dire dans
le compte rendu. Si l'app est inaccessible, le signaler dès le début et garder l'Excel : le relevé
pourra être ajouté plus tard.

## Format des relevés

Champs communs : `date` (AAAA-MM-JJ, identique au nom du document) et `valeur` (le chiffre principal).

| Suivi | Autres champs |
|---|---|
| `valorisation` | `heure, hors70, vente, marge, articles, negNb, negVal, rayons[{r, v, nb, nn, nv}]` |
| `nonvendus` | `articles, base, direct, top50, ages[{n, base, direct, nb}], liste[{itm, lib, liv, st, t, v}]` |
| `marge` | `periode, theorique, margeRealisee, margeTheorique, ca, servie, indice, point, pointEuros, rayons[{r, ca, real, theo}]` |

`servie`, `theorique` et la `valeur` de `marge` sont en pour cent (25,43 et non 0,2543).

## Ajouter un quatrième suivi

Créer `suivis/<id>` avec `{nom, court, ordre, frequence, maxJours, unite, consigne, skill}`, puis écrire
des relevés `{date, heure?, valeur, indicateurs[{n, v, u}], lignes[{n, v}]}` dans `releves_<id>`. La page
les affiche sans modification.

Dans la web app, un nouveau suivi s'ajoute dans `lib/releves.js` (`SUIVIS` et `FORMES`).

# De l'artefact à la web app

À suivre par une session Claude dans le cloud. Les coworks n'ont rien de plus à faire, et la clé de la
web app n'est jamais sur la machine du magasin : elle est enregistrée dans l'environnement cloud.

1. Pour chaque suivi (`valorisation`, `nonvendus`, `marge`), lister la collection `releves_<suivi>` de
   l'artefact « Pilotage magasin », enregistrée dans un fichier (`as_file`), toutes les pages.
2. Lancer `python3 -I scripts/envoyer.py https://<app>.vercel.app <suivi> FICHIER`. Renvoyer un relevé
   déjà présent est sans effet.
3. Si une ligne `ERREUR` apparaît, la rapporter telle quelle. Ne modifier aucun relevé, ni l'artefact, ni
   ce dépôt. Signaler aussi un suivi dont le dernier relevé est en retard.
