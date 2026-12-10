-- =====================================================================
-- Espace MJ FORM — contenu de départ
--
-- Rejouable sans risque : chaque bloc vérifie d'abord que son contenu
-- n'existe pas déjà (par le slug). Ce fichier ne contient AUCUN
-- identifiant de connexion : le compte admin de test est créé par
-- `npm run seed`, qui lit ses identifiants dans supabase/seed.local.json
-- (fichier ignoré par git).
--
-- Les prix des formations en ligne sont à NULL : « à définir ». Une
-- formation sans prix s'affiche, mais ne peut pas être achetée.
-- =====================================================================

do $$
declare
  f uuid;
  m uuid;
begin
  -- -------------------------------------------------------------------
  -- Atelier pilote en présentiel — vendredi 4 décembre 2026, 19 h, Sète
  -- -------------------------------------------------------------------
  if not exists (select 1 from public.workshops where slug = 'ia-ventes-des-fetes-2026-12-04') then
    insert into public.workshops (slug, title, theme, description, starts_at,
      duration_minutes, location_name, address, price_cents, capacity, status, formation_id)
    values ('ia-ventes-des-fetes-2026-12-04',
      'L''IA pour booster vos ventes des fêtes',
      'Ventes de fin d''année',
      'Un atelier pratique en petit groupe : vous repartez avec vos fiches produits, vos publications et vos messages clients des fêtes, prêts à servir.',
      timestamptz '2026-12-04 19:00:00 Europe/Paris',
      150, 'Sète', null, 4900, 12, 'publie',
      (select id from public.formations where slug = 'bases-ia-commerce'));
  end if;
end $$;
