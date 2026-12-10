# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commandes

```bash
npm run dev      # Serveur de développement → http://localhost:4321
npm run build    # Build de production
npm run preview  # Prévisualiser le build
npm run backup   # Sauvegarde des tables Supabase (JSON local + archive .gz sur Framaspace)
```

Il n'y a pas de tests automatisés ni de linter configurés.

Déclencher manuellement la synchronisation HelloAsso en local :

```bash
curl http://localhost:4321/api/cron/sync-members \
  -H "Authorization: Bearer <CRON_SECRET>"
```

## Stack

- **Astro 5** (SSR server-side) avec l'adaptateur **Vercel**
- **Supabase** — PostgreSQL + Auth (magic link)
- **HelloAsso** — source des données membres et transactions
- **Resend** — envoi d'emails (conventions, convocations, confirmations)
- **Brevo** — outil de newsletter, alimenté une fois par jour depuis la base

## Architecture

### Flux de données

HelloAsso est la source de vérité pour les membres et leurs transactions. `src/lib/sync-members.ts` contient toute la logique d'import : il récupère les formulaires d'adhésion (type `Membership`) et les boutiques (type `Shop`), puis fait un `upsert` vers Supabase sur les tables `membres` (clé de conflit : `email`) et `transactions` (clé de conflit : `helloasso_order_id`).

Le sync est déclenché automatiquement toutes les heures par Vercel Cron (`vercel.json`) via `POST /api/cron/sync-members` (sécurisé par Bearer token `CRON_SECRET`), ou manuellement depuis l'interface `/admin`.

Les transactions saisies manuellement depuis l'admin ont un `helloasso_order_id` préfixé `manual_` pour les distinguer des transactions HelloAsso — elles ne sont donc pas écrasées par les syncs.

### Authentification

Magic link via Supabase Auth. La session est stockée dans deux cookies httpOnly (`sb-access-token`, `sb-refresh-token`) posés par `src/pages/auth/set-session.ts` après réception du hash de callback.

Le middleware (`src/middleware.ts`) intercepte toutes les routes protégées, reconstitue la session Supabase depuis les cookies, et vérifie le `role` en base pour l'accès admin.

Routes protégées :
- `/espace-membre/*` → tout membre connecté
- `/admin/*` → membre avec `role = 'admin'`

### Clients Supabase

Deux clients dans `src/lib/supabase.ts` :
- `supabase` — client public (anon key), utilisé dans les pages SSR pour les données membres
- `createAdminClient()` — client service role (bypass RLS), réservé aux routes API et au middleware admin

### Pages et API

Les pages `.astro` font leurs requêtes Supabase directement dans le frontmatter (côté serveur). Les interactions dynamiques (modals, création de membres/transactions) passent par des API routes TypeScript dans `src/pages/api/admin/`.

### Base de données

**`membres`** — un enregistrement par adhérent ; les champs `structure` et `role` sont saisis manuellement et ne sont pas écrasés lors des syncs HelloAsso.

**`transactions`** — liée à `membres` via `membre_id` ; types : `adhesion`, `don`, `don_defiscalise`, `apport_associatif` ; moyens de paiement : `helloasso`, `cheque`, `virement`.

**`syncs`** — journal des synchronisations (démarrage, fin, statut, compteurs).

**`newsletter_inscriptions`** — une ligne par adresse inscrite à la newsletter (`email` unique) ; `brevo_exported_at` reste vide tant que l'adresse n'a pas été envoyée à Brevo. Script de création : `supabase/newsletter_inscriptions.sql`.

**`conseils_administration`** — un enregistrement par conseil d'administration (`numero` unique). Présences, invités, diffusion, ordre du jour (points avec minutes, questions, actions, décision) et agenda sont stockés en JSONB ; le format est décrit en tête de `supabase/conseils_administration.sql` et typé dans `src/lib/ca.ts`.

### Conseils d'administration

La page `/admin/ca` liste les CA et en crée un nouveau (numéro suivant, composition et diffusion reprises du CA précédent). `/admin/ca/[id]` est l'éditeur (rendu côté navigateur, enregistré par `PUT /api/admin/ca`) ; `/admin/ca/[id]/cr` affiche le compte rendu mis en page comme le modèle Word (`Saindo_CR_CA_TEMPLATE.docx`), à imprimer en PDF. Le relevé de décisions et les minutes sont générés à partir des points de l'ordre du jour. Le quorum compte les administrateurs présents et ceux qui ont donné pouvoir à un présent, à la majorité absolue.

### Newsletter

`POST /api/newsletter` enregistre l'adresse dans `newsletter_inscriptions` (une adresse déjà inscrite est ignorée). Tous les membres y sont aussi inscrits (`src/lib/newsletter-membres.ts`), après chaque synchronisation HelloAsso et avant chaque export ; une personne désinscrite dans Brevo n'est pas réabonnée. Une fois par jour, Vercel Cron appelle `GET /api/cron/export-newsletter` (Bearer `CRON_SECRET`) : `src/lib/export-newsletter-brevo.ts` envoie à Brevo les lignes non encore exportées, les ajoute à la liste `BREVO_LIST_ID`, puis renseigne `brevo_exported_at`. Une ligne en échec est retentée au passage suivant.

La page `/admin/newsletter` liste les inscriptions avec leur état d'export et permet de lancer le même export à la demande (`POST /api/admin/export-newsletter`, réservé aux admins). Un export traite au plus 500 adresses.

### Site vitrine WordPress

Les pages publiques (accueil, je-contribue, j-ai-un-projet, questionnaire, FAQ, qui-sommes-nous) sont sur un WordPress hébergé chez Privianet, sur `saindo.org`. L'application Astro ne sert que l'espace membre, l'admin et les API, sur `app.saindo.org` ; sa racine `/` redirige vers `/login`. Le plugin WordPress, le générateur de pages et la procédure sont dans `wordpress/`. Les anciennes pages Astro restent consultables dans l'historique git (commit `1b5d9b1`).

L'application expose pour WordPress :
- `GET /api/public/collecte` — chiffres de la jauge (logique partagée avec l'accueil dans `src/lib/collecte.ts`)
- `POST /api/newsletter` et `POST /api/candidature-projet` — formulaires, appelés en cross-origin

Ces trois routes renvoient des en-têtes CORS (`src/lib/cors.ts`) pour les origines listées dans `CORS_ORIGINS` (défaut : `https://saindo.org,https://www.saindo.org`).

### Styles

Un seul fichier de tokens CSS partagé : `src/styles/theme.css`. Il définit toutes les variables CSS (couleurs, badges, statuts). À importer en tête de chaque page avec `import '../../styles/theme.css'`. Les styles de composants sont écrits inline dans chaque fichier `.astro`.

## Variables d'environnement

```env
HELLOASSO_CLIENT_ID=
HELLOASSO_CLIENT_SECRET=
CRON_SECRET=              # obligatoire : sans elle, les routes /api/cron/* refusent tout appel
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
PUBLIC_SITE_URL=          # origine de l'application, utilisée dans les liens des emails
CORS_ORIGINS=             # origines autorisées sur les API publiques (défaut : saindo.org)
BREVO_API_KEY=            # clé API Brevo (export quotidien de la newsletter)
BREVO_LIST_ID=            # identifiant numérique de la liste Brevo qui reçoit les inscriptions
```

## Déploiement

Push sur `main` → déploiement automatique Vercel. Les variables d'environnement sont à configurer dans **Vercel → Settings → Environment Variables**.

Pour passer un compte en admin : **Supabase → Table Editor → membres** → changer `role` de `membre` à `admin`.
