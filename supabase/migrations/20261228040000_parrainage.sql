-- =====================================================================
-- Parrainage : 10 € pour le filleul, 10 € pour le parrain
-- =====================================================================
-- Rien n'est supprimé : on AJOUTE des réglages et des colonnes. Les
-- anciens paliers (discount_threshold…) restent en base, inutilisés.
--
-- Le filleul paie 10 € de moins sur son premier achat. Le parrain gagne
-- 10 € de cagnotte quand cet achat a passé les 14 jours de garantie.
-- La cagnotte n'est pas un compteur modifiable : elle est CALCULÉE à
-- partir des achats. Un remboursement la corrige donc tout seul.

alter table public.referral_settings
  add column active             boolean not null default true,
  add column welcome_cents      integer not null default 1000 check (welcome_cents >= 0),
  add column reward_cents       integer not null default 1000 check (reward_cents >= 0),
  add column hold_days          integer not null default 14 check (hold_days >= 0),
  add column min_purchase_cents integer not null default 3000 check (min_purchase_cents >= 100);

-- Ce que chaque achat doit au parrainage, figé au moment de payer : un
-- changement de réglage ne touche jamais un achat déjà fait.
alter table public.purchases
  add column referrer_id             uuid references public.profiles (id) on delete set null,
  add column referral_discount_cents integer not null default 0 check (referral_discount_cents >= 0),
  add column referral_reward_cents   integer not null default 0 check (referral_reward_cents >= 0),
  add column credit_used_cents       integer not null default 0 check (credit_used_cents >= 0),
  add constraint purchases_referrer_autre check (referrer_id is null or referrer_id <> user_id);
create index purchases_referrer_idx on public.purchases (referrer_id) where referrer_id is not null;

-- Cagnotte d'un membre. Un filleul ne compte qu'une fois.
create or replace function public.referral_wallet(p_user uuid)
returns table (signed_up integer, buyers integer, available_cents integer, pending_cents integer, used_cents integer)
language sql
stable
security definer
set search_path = ''
as $$
  with earned as (
    select distinct on (pu.user_id) pu.referral_reward_cents as cents,
           pu.paid_at <= now() - make_interval(days => s.hold_days) as ready
    from public.purchases pu
    cross join public.referral_settings s
    where pu.referrer_id = p_user and pu.status = 'payee' and pu.referral_discount_cents > 0
    order by pu.user_id, pu.paid_at
  ),
  spent as (
    select coalesce(sum(credit_used_cents), 0)::int as cents
    from public.purchases where user_id = p_user and status = 'payee'
  )
  select
    (select count(*)::int from public.profiles where referred_by = p_user),
    (select count(*)::int from earned),
    greatest(0, coalesce((select sum(cents) from earned where ready), 0) - (select cents from spent))::int,
    coalesce((select sum(cents) from earned where not ready), 0)::int,
    (select cents from spent);
$$;

-- La même, pour soi seulement.
create or replace function public.my_referral_wallet()
returns table (signed_up integer, buyers integer, available_cents integer, pending_cents integer, used_cents integer)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.referral_wallet((select auth.uid())) where (select auth.uid()) is not null;
$$;

-- Ce qu'un membre peut déduire de son prochain achat. welcome_cents > 0 :
-- il a un parrain et n'a encore rien acheté.
create or replace function public.referral_terms(p_user uuid)
returns table (referrer_id uuid, welcome_cents integer, reward_cents integer, credit_cents integer, min_purchase_cents integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when w.ok then p.referred_by end,
    case when w.ok then s.welcome_cents else 0 end,
    case when w.ok then s.reward_cents else 0 end,
    (select available_cents from public.referral_wallet(p.id)),
    s.min_purchase_cents
  from public.profiles p
  cross join public.referral_settings s
  cross join lateral (
    select s.active and p.referred_by is not null and not exists (
      select 1 from public.purchases pu
      where pu.user_id = p.id and pu.status = 'payee' and pu.amount_cents > 0
    ) as ok
  ) w
  where p.id = p_user;
$$;

revoke all on function public.referral_wallet(uuid), public.referral_terms(uuid), public.my_referral_wallet() from public, anon, authenticated;
grant execute on function public.referral_wallet(uuid), public.referral_terms(uuid) to service_role;
grant execute on function public.my_referral_wallet() to authenticated;
