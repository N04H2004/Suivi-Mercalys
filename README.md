# Suivi Mercalys

Code de l'app **Pilotage magasin**, un artefact Claude alimenté par 3 coworks qui lisent Mercalys.

| Cowork (skill) | Suivi dans l'app | Rythme prévu |
|---|---|---|
| `mercalys-valorisation-stock` | `valorisation` : valeur du stock | chaque jour à 14 h |
| `mercalys-stocks-non-vendus` | `nonvendus` : stock sans vente depuis 6 mois | chaque semaine |
| `mercalys-marge-theorique-point-surbine` | `marge` : marge réalisée et point de surbine | chaque mois |

```
Mercalys → cowork → Excel → scripts/releve.py → relevé JSON → base de l'artefact → page
```

- `index.html` : la page, identique à l'artefact publié. Elle se met à jour seule à chaque relevé.
- `scripts/releve.py` : convertit l'Excel d'un cowork en relevé (Python 3 et openpyxl).
- `ALIMENTATION.md` : ce que chaque cowork doit faire une fois son Excel terminé.
- `tests/` : `python3 -m unittest discover tests`

**Ce dépôt est public : n'y mettre aucun chiffre du magasin.** Les relevés vivent uniquement dans la
base de l'artefact, qui est privé. Le `.gitignore` écarte les Excel et les relevés.

La page lit ses données par `claude.use('db')` : elle ne fonctionne donc que dans Claude. Ouverte
ailleurs (GitHub Pages, Vercel, fichier local), elle s'affiche sans relevé.

Pour modifier l'app : changer `index.html` ici, puis demander à Claude de republier l'artefact
« Pilotage magasin » avec ce fichier. Un commit seul ne change pas la page publiée.
