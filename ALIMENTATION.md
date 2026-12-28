# Du cowork à la web app Pilotage

À suivre par un cowork **après** avoir terminé son Excel et ses contrôles. Rien ici ne touche à Mercalys.

## 1. Convertir l'Excel

Dans le dossier de travail, avec `releve.py` (dossier `scripts` de ce dépôt) :

| Cowork | Commande |
|---|---|
| Valorisation du stock | `python3 -I releve.py valorisation "Historique valorisation - PDV <n°>.xlsx" sortie --tout` |
| Stocks non vendus | `python3 -I releve.py nonvendus "Stocks non vendus 6 mois - PDV <n°>.xlsx" sortie` |
| Marge et surbine | `python3 -I releve.py marge "Marge théorique 12 mois - PDV <n°>.xlsx" sortie` |

- Valorisation : partir de l'**historique**, pas du classeur du jour, avec `--tout` pour convertir tous
  les jours.
- Marge : le classeur doit être complet et recalculé, sinon le script s'arrête.
- Si le script affiche `ERREUR`, ne rien enregistrer et rapporter le message. Ne jamais corriger ni
  estimer un chiffre à la main.

## 2. Envoyer

La clé (page **Compte** de l'app) est dans un fichier texte de la machine du magasin, jamais dans ce
dépôt ni dans une conversation. En créer une nouvelle remplace l'ancienne.

`python3 -I envoyer.py https://<app>.vercel.app <suivi> FICHIER_CLE sortie/releves_<suivi>`

- Les 10 derniers jours du dossier sont envoyés : un envoi manqué est rattrapé le lendemain. Un relevé
  déjà présent est sans effet, un relevé corrigé remplace l'ancien.
- Chaque ligne doit commencer par `OK`. Sinon, rapporter le message et garder l'Excel : les jours plus
  anciens s'importent aussi depuis la page de l'app.
- L'adresse de l'app doit être autorisée dans les réglages réseau de Claude.

## Format des relevés

Champs communs : `date` (AAAA-MM-JJ, identique au nom du document) et `valeur` (le chiffre principal).

| Suivi | Autres champs |
|---|---|
| `valorisation` | `heure, hors70, vente, marge, articles, negNb, negVal, rayons[{r, v, nb, nn, nv}]` |
| `nonvendus` | `articles, base, direct, top50, ages[{n, base, direct, nb}], liste[{itm, lib, liv, st, t, v}]` |
| `marge` | `periode, theorique, margeRealisee, margeTheorique, ca, servie, indice, point, pointEuros, rayons[{r, ca, real, theo, cat}], aDate{du, au, jours, part, marge, ca, rayons[{r, ca, real}]}` |

Marge : `valeur` est la marge théorique à date (depuis le 1er janvier, détail dans `aDate`), `theorique` le
forecast 12 mois, `servie` la marge TAVR, `margeRealisee` et `ca` les 12 derniers mois.
`servie`, `theorique` et la `valeur` de `marge` sont en pour cent (25,43 et non 0,2543).

## Ajouter un quatrième suivi

L'ajouter dans `lib/releves.js` (`SUIVIS` et `FORMES`).
