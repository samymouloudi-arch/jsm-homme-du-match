# jsm-homme-du-match

Vote de l'homme du match pour La JSM : https://lajsm.netlify.app

- `public/` : le site. Netlify publie ce dossier à chaque envoi sur `main`.
- `public/affiches/` : les affiches des joueurs, inscrites dans la liste `AFF` de `public/index.html`.
- `public/config.js` : adresse et clé publique du projet Supabase. Ne jamais y mettre une clé secrète.
- `supabase.sql` : la base de données (tables, règles de vote, fermeture). On peut le relancer sans perdre les votes.

Le code admin est dans Supabase : `select code from jsm.admin;`
