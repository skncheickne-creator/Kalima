# Bayān — بَيَان (anciennement Kalima)

La grammaire arabe simplifiée : chaque mot de la phrase s'assoit sur un trône (Rafʿ, Naṣb, Jarr, Jazm ou neutre), et la fin du mot est sa couronne.

## Les 3 espaces

1. **L'idée** : la méthode des trônes, les 4 questions (nature, rôle, trône, couronne), les 5 trônes et les rois sans couronne.
2. **Exercices** : l'élève assoit chaque mot sur son trône, en 3 niveaux.
3. **Les rôles** : tous les rôles expliqués, classés Débutant, Intermédiaire, Avancé.

## Mise en ligne

Le projet est un Worker Cloudflare (`wrangler.jsonc`) relié à ce dépôt : chaque modification sur GitHub le remet en ligne automatiquement en une à deux minutes.

## Fichiers

- `public/index.html` : toute l'application (textes, phrases d'exercices, rôles).
- `public/manifest.json`, `public/sw.js`, `public/icon-*.png` : installation sur téléphone et fonctionnement hors connexion.

## Les rôles (الوَظَائِف)

`docs/wazaif.md` : les 31 rôles, avec la règle simplifiée en arabe et sa traduction française, des exemples et l'iʿrāb. Plan inspiré de la *Ājurrūmiyya* d'Ibn Ājurrūm ; texte rédigé pour Kalima. L'application affiche les mêmes règles, une page par rôle (`#role-fail`, `#role-hal`…).
