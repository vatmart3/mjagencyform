import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/* =====================================================================
   Lecture pour les VISITEURS (personne connectée : non).

   La base ne donne rien au rôle anonyme : la RLS est écrite pour les
   membres connectés, et les tests (supabase/tests/rls.test.sql)
   vérifient qu'un visiteur ne lit ni les contenus de leçons, ni les
   profils, ni la communauté.

   Pour montrer le catalogue, les programmes, les prix et les dates à un
   visiteur, le serveur lit donc lui-même la base, avec la clé serveur,
   en respectant trois règles :
   1. uniquement les colonnes listées ci-dessous (jamais `*`) ;
   2. uniquement ce qui est publié (formations « publiee », ateliers
      « publie ») ;
   3. jamais de contenu de leçon, de membre ni de message.

   Ce module est le SEUL endroit où ces listes vivent : toute nouvelle
   lecture visiteur passe par lui.
   ===================================================================== */

/** Client serveur des lectures visiteur (null si la clé serveur manque : vitrine vide). */
export const publicDb = () => createAdminClient();

/** Colonnes publiques d'une formation et de son programme (titres et durées des leçons). */
export const PUBLIC_TREE = `id, slug, title, subtitle, description, cover_path, is_free, price_online_cents, price_onsite_cents,
  duration_minutes, status, position, first_module_number, track, number, level, reflexes, next_formation_id,
  en_avant, accroche, resultats,
  modules(id, title, description, position, video_title, video_minutes,
    lessons(id, module_id, title, summary, position, duration_minutes, has_video, has_slides, is_preview, status))`;

/** Colonnes publiques d'un atelier. */
export const PUBLIC_WORKSHOP = "id, title, theme, description, starts_at, duration_minutes, location_name, address, price_cents, capacity, status";

/** Statuts de formation visibles d'un visiteur. */
export const PUBLISHED = "publiee";
/** Statuts d'atelier visibles d'un visiteur (un atelier annulé reste affiché barré). */
export const VISIBLE_WORKSHOPS = ["publie", "termine", "annule"];
