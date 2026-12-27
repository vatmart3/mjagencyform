# Espace MJ FORM

La plateforme de formation privée de MJ FORM (branche formation de MJ LAB /
MJAGENCY, Sète) : formations en ligne, ateliers en présentiel, communauté,
parrainage, niveaux de maîtrise IA et attestations.

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Auth,
Postgres + RLS, Storage) · GSAP · React Three Fiber · Stripe (sans SDK).

> **Next.js 16 :** le fichier « middleware » s'appelle désormais
> `src/proxy.ts`. La doc de la version installée est dans
> `node_modules/next/dist/docs/`.

## Avancement

| Étape | Contenu | État |
|---|---|---|
| 1 | Projet, schéma Supabase + RLS, authentification, écran de connexion | ✅ |
| 2 | Espace stagiaire : accueil, catalogue, lecteur de leçon, progression | — |
| 3 | Back-office admin (contenus + membres) | — |
| 4 | Paiements Stripe + webhook | — |
| 5 | Ateliers, Comptoir, parrainage | — |
| 6 | Niveaux, quiz, attestations PDF | — |
| 7 | Finitions, performance, déploiement | — |

## Mise en service (≈ 15 minutes)

### 1. Créer le projet Supabase

[supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
Région **Europe (Paris ou Francfort)** : les données des stagiaires restent
dans l'UE. Un projet dédié à MJ FORM, pas un projet partagé avec autre chose.

### 2. Créer les tables

**SQL Editor** → coller et exécuter, **dans cet ordre** :

1. `supabase/migrations/20261203090000_schema.sql` — toutes les tables et leur RLS
2. `supabase/migrations/20261203090100_storage_et_reglages.sql` — buckets privés et réglages par défaut
3. `supabase/seed.sql` — les 3 formations et l'atelier pilote du 4 décembre

(Avec la CLI Supabase : `supabase link` puis `supabase db push`.)

### 3. Régler l'authentification

**Authentication → URL Configuration**

- *Site URL* : l'adresse de production, `https://mjagencyform.vercel.app`.
  Tous les liens des emails (mot de passe oublié, lien de connexion,
  changement d'adresse) partent de cette adresse : si elle reste sur
  `http://localhost:3000`, ils renvoient vers un ordinateur de développement.
- *Redirect URLs* : `https://mjagencyform.vercel.app/**`, plus
  `http://localhost:3000/**` pour travailler en local.

**Authentication → Sign In / Providers → Email** : laisser *Confirm email*
activé, longueur minimale du mot de passe : 8.

**Authentication → Emails → Templates** : remplacer chaque modèle par le
fichier correspondant de `supabase/templates/` (en français, liens qui
marchent même ouverts sur un autre appareil) :

| Modèle Supabase | Fichier | Objet suggéré |
|---|---|---|
| Confirm signup | `confirmation.html` | Activez votre espace MJ FORM |
| Magic Link | `magic_link.html` | Votre lien de connexion MJ FORM |
| Reset Password | `recovery.html` | Choisissez un nouveau mot de passe |
| Change Email Address | `email_change.html` | Confirmez votre nouvelle adresse |

**Authentication → Emails → SMTP Settings** : ⚠️ l'envoi intégré de
Supabase n'écrit qu'aux membres de l'équipe du projet, et à quelques emails
par heure. Pour que de vrais stagiaires reçoivent leurs emails, brancher un
SMTP, au choix :

- **Resend** (si le domaine `mjagency.eu` est « Verified » sur resend.com/domains) :
  hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe = une
  clé API Resend, expéditeur `formation@mjagency.eu`.
- **Gmail** (sans domaine) : activer la validation en deux étapes du compte,
  créer un « mot de passe d'application » (myaccount.google.com/apppasswords),
  puis hôte `smtp.gmail.com`, port `465`, utilisateur et expéditeur = l'adresse
  Gmail, mot de passe = le mot de passe d'application (500 emails par jour).

Nom de l'expéditeur : `MJ FORM`. Le mot de passe SMTP se saisit uniquement
dans Supabase : jamais dans ce dépôt.

### 4. Variables d'environnement

```bash
cp .env.example .env.local
```

Remplir avec **Project Settings → API Keys** (chaque variable est expliquée
dans le fichier).

### 5. Installer, créer le compte admin, lancer

```bash
npm install
```

```bash
npm run seed
```

```bash
npm run dev
```

`npm run seed` crée le compte admin de test et lui donne le rôle admin.
Ses identifiants sont dans `supabase/seed.local.json` — fichier **ignoré
par git** (le dépôt est public). Pour choisir l'email et le mot de passe,
copier `supabase/seed.example.json` vers `seed.local.json` avant de lancer
la commande ; on peut y lister Jérémy et Matheis.

Les rôles se changent ensuite depuis le back-office (étape 3), ou en SQL :

```sql
update public.profiles set role = 'admin' where email = 'quelquun@exemple.fr';
```

## Tester l'étape 1

1. Ouvrir `http://localhost:3000/admin` sans être connecté → renvoi vers
   `/connexion`, avec « vous y serez ramené juste après ».
2. Se connecter avec le compte admin → retour direct sur `/admin`.
3. Se déconnecter, puis **Créer mon espace** avec une vraie adresse →
   email de confirmation → clic → accueil « Votre adresse est confirmée ».
4. Ce compte stagiaire ouvre `/admin` → renvoyé à l'accueil.
5. Onglet **Lien par email** → lien magique → connecté.
6. **Oublié ?** → email → choix d'un nouveau mot de passe.
7. Parrainage : copier le code affiché sur l'accueil, ouvrir
   `/inscription?parrain=LE-CODE` en navigation privée → champ prérempli.
   Un code inventé est refusé avec un message clair.
8. Sur téléphone : l'objet 3D devient un bandeau, le formulaire passe dessous.

## Vente : pages publiques, achats, ateliers

**Pages visibles sans compte** (`src/lib/supabase/proxy.ts`, liste
`SHOWCASE`) : `/classe`, `/classe/<formation>`, `/calendrier`,
`/a-propos`, `/par-ou-commencer`. Elles lisent la base côté serveur avec
des colonnes choisies (`src/lib/public-read.ts`) ; le rôle `anon` reste
interdit partout.

**Achat en ligne fermé tant que les vidéos manquent** : `isOnSale`
(`src/lib/sale.ts`). Une formation fermée affiche « Prévenez-moi à
l'ouverture » (table `alertes`, visible dans `/admin/alertes`).

**Tables ajoutées** (migrations `20261227*`) :

| Table | Rôle |
|---|---|
| `avis` | Avis des stagiaires, publiés par un admin avec leur accord |
| `alertes` | « Prévenez-moi » (bientôt / ouverture), avec consentement |
| `packs`, `pack_formations` | Pack Démarrage (formations 1 + 3) |
| `creneaux_souhaites` | « Quel moment vous arrange ? » quand aucune date n'est prévue |

`purchases` gagne le type `pack`, `pack_id`, `amount_refunded_cents`,
`refunded_at` ; `enrollments` gagne `purchase_id` (le remboursement ne
referme que les accès ouverts par cet achat).

**Ateliers** : `hold_workshop_seat` bloque une place ~30 min sous verrou
(jamais de surréservation), `confirm_workshop_booking` la confirme au
paiement. Back-office : `/admin/ateliers`.

**Webhook Stripe** (`/api/stripe/webhook`) : abonner l'endpoint à
`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `checkout.session.expired` et
`charge.refunded`.

**Catalogue Stripe** : `npm run stripe:catalogue` simule (rien n'est
écrit) ; `-- --appliquer` crée produits et prix. `STRIPE_API_BASE`
permet de viser un faux Stripe en test local.

## Sécurité

- **Aucune page sans connexion.** `src/proxy.ts` intercepte toutes les
  routes ; chaque page et chaque action serveur revérifient l'utilisateur
  (`src/lib/auth.ts`).
- **RLS sur toutes les tables**, rien d'ouvert au rôle `anon`. Le programme
  d'une formation verrouillée est visible (titres des leçons), son contenu
  non. Le corrigé des quiz est dans une table que seuls les admins lisent.
  Les achats, inscriptions et réservations ne s'écrivent que côté serveur.
- **Fichiers privés.** Trois buckets sans URL publique ; une URL signée ne
  peut être produite que pour un fichier auquel on a droit.
- **Le rôle admin** ne vient jamais du formulaire d'inscription : un
  trigger empêche un stagiaire de modifier son rôle, son code de parrainage
  ou son parrain.
- **Pas d'énumération de comptes** : lien magique et mot de passe oublié
  répondent pareil que l'adresse existe ou non.
- **Pas de redirection piégée** : `?suite=` n'accepte qu'un chemin interne.

### Tests de la base

60 vérifications de RLS (anonyme, stagiaire, admin, isolation entre
stagiaires, stockage, places restantes) sur un Postgres **jetable** :

```bash
PGHOST=localhost PGUSER=postgres npm run test:db
```

Le script crée la base `mjform_test`, y simule l'environnement Supabase
(`supabase/tests/supabase-shim.sql`), applique migrations et seed, puis
`supabase/tests/rls.test.sql`. Il ne touche jamais au vrai projet.

## Déploiement Vercel

Un **nouveau** projet Vercel, distinct du site MJ AGENCY, sur ce même dépôt :
**Root Directory = `espace-mjform`**, framework Next.js détecté seul.
Y reporter les variables de `.env.local` (avec `NEXT_PUBLIC_SITE_URL` =
l'adresse de production), puis ajouter cette adresse aux *Redirect URLs*
de Supabase.

Le `.vercelignore` à la racine du dépôt empêche le site vitrine de publier
ce dossier. Si le projet de la plateforme refusait de se construire à
cause de lui, c'est qu'il est lu depuis la racine du dépôt : déplacer
alors la plateforme dans son propre dépôt.

## Structure

```
src/
  proxy.ts                    protection de toutes les routes
  lib/auth.ts                 profil courant, requireProfile, requireAdmin
  lib/supabase/               clients serveur, navigateur, service, proxy
  app/(auth)/                 connexion, inscription, mots de passe
  app/auth/confirm            arrivée des liens envoyés par email
  app/(espace)/               espace stagiaire
  app/admin/                  back-office (rôle admin)
  components/auth/            objet 3D (GlassScene), accroche animée
supabase/
  migrations/                 schéma, RLS, stockage
  seed.sql                    contenu de départ (sans identifiants)
  templates/                  emails d'authentification en français
  tests/                      tests de RLS
scripts/seed.ts               compte admin de test
```
