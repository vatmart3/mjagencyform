-- =====================================================================
-- Porte d'entrée : l'arrivée dans la communauté devient un CHOIX
-- =====================================================================
-- Jusqu'ici, chaque inscription confirmée publiait automatiquement
-- « Prénom rejoint MJ FORM ». Désormais rien n'est publié tout seul :
-- après l'inscription, l'écran « Commencez ici » propose une case
-- (décochée par défaut) « Annoncer mon arrivée ». La publication reste
-- faite par la BASE (texte, numéro de membre, une seule fois), mais à la
-- demande du membre lui-même.
--
-- Rien n'est publié ni retiré pour les membres déjà inscrits : leurs
-- arrivées existantes restent telles quelles.

drop trigger if exists on_auth_user_welcome on auth.users;
drop trigger if exists on_auth_user_welcome_confirmed on auth.users;
drop function if exists public.publish_welcome();

-- Publie l'arrivée du membre connecté. Renvoie vrai si elle est en ligne
-- (publiée maintenant ou déjà là), faux si elle ne peut pas l'être
-- (équipe, prénom vide).
create or replace function public.announce_arrival()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid := auth.uid();
  v_first text;
  v_no    integer;
  v_mots  constant text[] := array[
    'Bienvenue {prenom}, on vous attendait ! 👋 Dites-nous en commentaire quel est votre métier et ce que vous aimeriez faire avec l’IA.',
    'Bienvenue {prenom} ! 🙌 Ici, aucune question n’est bête : posez la première quand vous voulez, on vous répond.',
    'Bienvenue {prenom} ! ☕ Le café est prêt, l’IA aussi. Racontez-nous votre activité, on vous dira par où commencer.',
    'Bienvenue {prenom}, votre place était réservée ! ✨ Faites un tour dans la Salle de classe, puis dites-nous ce qui vous tente.',
    'Bienvenue {prenom} ! 🚀 Vous venez de prendre de l’avance. Quelle tâche vous fait perdre le plus de temps en ce moment ?'
  ];
begin
  if v_id is null then
    return false;
  end if;
  if exists (select 1 from public.posts where author_id = v_id and category = 'bienvenue') then
    return true;
  end if;

  select first_name into v_first
    from public.profiles where id = v_id and role = 'stagiaire';
  if coalesce(trim(v_first), '') = '' then
    return false;
  end if;

  -- Deux annonces à la même seconde ne prennent pas le même numéro.
  perform pg_advisory_xact_lock(hashtext('mjform.bienvenue'));
  -- Numéro = rang d'inscription parmi les stagiaires (jamais en dessous
  -- du dernier numéro attribué, pour qu'aucun numéro ne se répète).
  select greatest(
           (select count(*) from public.profiles p, public.profiles me
             where me.id = v_id and p.role = 'stagiaire' and p.created_at <= me.created_at),
           coalesce((select max(member_no) from public.posts), 0) + 1)
    into v_no;

  insert into public.posts (author_id, category, title, body, member_no)
  values (v_id, 'bienvenue', v_first || ' rejoint MJ FORM',
          replace(v_mots[v_no % array_length(v_mots, 1) + 1], '{prenom}', v_first), v_no)
  on conflict do nothing;
  return true;
end;
$$;

revoke all on function public.announce_arrival() from public, anon;
grant execute on function public.announce_arrival() to authenticated;

-- ---------------------------------------------------------------------
-- Code de parrainage saisi APRÈS l'inscription (dans le profil)
-- ---------------------------------------------------------------------
-- L'inscription ne demande plus le code : un lien d'invitation le
-- transmet tout seul, sinon le membre peut le saisir dans son profil,
-- une seule fois, dans les 30 jours qui suivent son inscription.
-- Renvoie : 'ok', 'deja' (parrain déjà connu), 'inconnu', 'soi-meme',
-- 'trop-tard'.
--
-- Le verrou habituel (protect_profile_columns : un membre ne change pas
-- son parrain) reste en place ; seule cette fonction l'ouvre, le temps
-- de sa propre transaction, via un réglage local.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    new.role               := old.role;
    new.referral_code      := old.referral_code;
    if coalesce(current_setting('mjform.parrain_saisi', true), '') <> 'oui' then
      new.referred_by      := old.referred_by;
    end if;
    new.stripe_customer_id := old.stripe_customer_id;
    new.email              := old.email;
  end if;
  return new;
end;
$$;

create or replace function public.set_my_referrer(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid := auth.uid();
  v_me       public.profiles%rowtype;
  v_referrer uuid;
begin
  if v_id is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  select * into v_me from public.profiles where id = v_id;
  if v_me.referred_by is not null then
    return 'deja';
  end if;
  if v_me.created_at < now() - interval '30 days' then
    return 'trop-tard';
  end if;
  select id into v_referrer from public.profiles where referral_code = upper(trim(coalesce(p_code, '')));
  if v_referrer is null then
    return 'inconnu';
  end if;
  if v_referrer = v_id then
    return 'soi-meme';
  end if;
  perform set_config('mjform.parrain_saisi', 'oui', true);
  update public.profiles set referred_by = v_referrer where id = v_id;
  perform set_config('mjform.parrain_saisi', '', true);
  return 'ok';
end;
$$;

revoke all on function public.set_my_referrer(text) from public, anon;
grant execute on function public.set_my_referrer(text) to authenticated;
