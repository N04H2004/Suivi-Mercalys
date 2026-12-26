# Suivi Mercalys

Web app **Pilotage magasin** : valeur du stock, stock sans vente, marge et point de surbine, alimentée
par 3 coworks qui lisent Mercalys. Accès réservé aux personnes invitées.

```
Mercalys → cowork → Excel → scripts/releve.py → scripts/envoyer.py → web app
```

**Ce dépôt est public : n'y mettre aucun chiffre du magasin, aucune clé, aucun mot de passe.**

## Mise en ligne (Vercel)

1. **Importer** ce dépôt : *Add New > Project*, sans rien changer aux réglages, puis *Deploy*.
2. **Base de données** : onglet *Storage* du projet, *Create Database*, *Neon* (Postgres), région
   Francfort, plan *Free*, puis la relier au projet. Vercel ajoute lui-même `DATABASE_URL`.
3. **Code d'installation** : *Settings > Environment Variables*, ajouter `CODE_INSTALLATION` avec une valeur
   au hasard d'au moins 10 caractères.
4. **Redéployer** (*Deployments > … > Redeploy*), ouvrir l'app et créer le premier compte avec ce code.
   Le code ne sert qu'une fois : supprimer ensuite la variable.
5. Dans l'app, page **Compte** : inviter les autres personnes et créer la clé des coworks.

## Sécurité

- Pas d'inscription libre : un administrateur crée un lien d'invitation, à usage unique, valable 3 jours.
- Mots de passe de 12 caractères au moins, stockés hachés (scrypt). Sessions, invitations et clé : seule
  leur empreinte est stockée.
- Session de 30 jours dans un cookie inaccessible aux scripts. Changer le mot de passe ou supprimer le
  compte déconnecte tous les appareils.
- Blocage de 15 minutes après 10 essais ratés. Journal des connexions et des envois.
- Deux rôles : membre (consulter, cocher les articles) et administrateur.
- La clé des coworks est dans un fichier de la machine du magasin. Elle permet seulement d'envoyer ou de
  remplacer des relevés, pas de les lire. En cas de doute, la remplacer dans la page **Compte**.
- Les pages ne contiennent aucun chiffre avant la connexion et n'appellent aucun service tiers.

## Le code

| Dossier | Rôle |
|---|---|
| `public/` | la page : `app.js` (tableaux de bord), `compte.js` (connexion, comptes) |
| `api/`, `lib/` | le serveur : droits, sessions, contrôle des relevés, base |
| `scripts/` | `releve.py` (Excel → relevé) et `envoyer.py` (relevé → web app) |
| `tests/` | `npm test` ; essai en local avec `node tests/serveur.js` |

`ALIMENTATION.md` décrit l'envoi des relevés.
