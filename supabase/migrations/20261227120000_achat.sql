-- =====================================================================
-- L'achat : Pack Démarrage, remboursements, places d'atelier, souhaits
-- =====================================================================
-- Rien n'est supprimé ni réécrit : on AJOUTE des tables et des colonnes.
-- Les achats, accès et réservations existants restent tels quels.

-- ---------------------------------------------------------------------
-- 1. Packs (aujourd'hui : le Pack Démarrage, formations 1 + 3)
-- ---------------------------------------------------------------------
create table public.packs (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title               text not null check (char_length(title) between 1 and 120),
  description         text check (char_length(description) <= 600),
  price_online_cents  integer check (price_online_cents >= 0),
  price_onsite_cents  integer check (price_onsite_cents >= 0),
  status              text not null default 'brouillon' check (status in ('brouillon', 'publie')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create trigger packs_touch before update on public.packs
  for each row execute function public.touch_updated_at();

create table public.pack_formations (
  pack_id       uuid not null references public.packs (id) on delete cascade,
  formation_id  uuid not null references public.formations (id) on delete cascade,
  position      integer not null default 0,
  primary key (pack_id, formation_id)
);
create index pack_formations_formation_idx on public.pack_formations (formation_id);

alter table public.packs           enable row level security;
alter table public.pack_formations enable row level security;
create policy "packs : lecture des publiés"
  on public.packs for select to authenticated
  using (status = 'publie' or (select public.is_admin()));
create policy "packs : écriture admin"
  on public.packs for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "pack_formations : lecture"
  on public.pack_formations for select to authenticated
  using (exists (select 1 from public.packs p where p.id = pack_id and (p.status = 'publie' or (select public.is_admin()))));
create policy "pack_formations : écriture admin"
  on public.pack_formations for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.packs, public.pack_formations from anon;

-- Le Pack Démarrage. Le prix « au lieu de » n'est pas stocké : il est
-- calculé à partir des prix réels des deux formations.
insert into public.packs (slug, title, description, price_online_cents, price_onsite_cents, status)
values (
  'pack-demarrage',
  'Pack Démarrage',
  'Les bases de l’IA, puis l’IA au travail dans votre entreprise : les deux formations pour bien commencer.',
  17900, 12900, 'publie'
);
insert into public.pack_formations (pack_id, formation_id, position)
select p.id, f.id, case f.slug when 'bases-ia-pour-de-vrai' then 1 else 2 end
from public.packs p, public.formations f
where p.slug = 'pack-demarrage' and f.slug in ('bases-ia-pour-de-vrai', 'bases-ia-commerce');

-- ---------------------------------------------------------------------
-- 2. Achats : type « pack », remboursements, lien accès ↔ achat
-- ---------------------------------------------------------------------
alter type public.purchase_kind add value if not exists 'pack';

alter table public.purchases
  add column pack_id               uuid references public.packs (id) on delete set null,
  add column amount_refunded_cents integer not null default 0 check (amount_refunded_cents >= 0),
  add column refunded_at           timestamptz;

-- La nouvelle valeur d'enum ne peut pas servir dans la même transaction :
-- on compare donc son texte.
alter table public.purchases drop constraint purchases_target;
alter table public.purchases add constraint purchases_target check (
  (kind = 'formation' and formation_id is not null)
  or (kind = 'atelier' and booking_id is not null)
  or (kind::text = 'pack' and pack_id is not null)
);
create index purchases_payment_intent_idx on public.purchases (stripe_payment_intent_id) where stripe_payment_intent_id is not null;

-- Quel achat a ouvert cet accès : un remboursement total le referme, et
-- seulement lui (un accès ouvert à la main par l'équipe n'est pas touché).
alter table public.enrollments
  add column purchase_id uuid references public.purchases (id) on delete set null;
create index enrollments_purchase_idx on public.enrollments (purchase_id) where purchase_id is not null;

-- ---------------------------------------------------------------------
-- 3. Places d'atelier : bloquer, confirmer, jamais de surréservation
-- ---------------------------------------------------------------------
-- Les deux fonctions verrouillent la ligne de l'atelier (FOR UPDATE) :
-- deux personnes sur la dernière place passent l'une après l'autre, la
-- seconde trouve l'atelier complet. Appelées par le serveur seulement.

create or replace function public.hold_workshop_seat(p_workshop_id uuid, p_user_id uuid, p_minutes integer default 32)
returns table (booking_id uuid, previous_session text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.workshops;
  live public.workshop_bookings;
  taken integer;
  prev text;
begin
  select * into w from public.workshops where id = p_workshop_id for update;
  if not found or w.status <> 'publie' or w.starts_at <= now() then
    raise exception 'atelier-ferme' using errcode = 'P0001';
  end if;

  -- Réservation vivante de la même personne : confirmée = déjà inscrite ;
  -- en attente = paiement abandonné ou en cours, on la remplace.
  select * into live from public.workshop_bookings
  where workshop_id = w.id and user_id = p_user_id and status <> 'annulee'
  for update;
  if found then
    if live.status = 'confirmee' then
      raise exception 'deja-inscrit' using errcode = 'P0001';
    end if;
    update public.workshop_bookings set status = 'annulee', hold_expires_at = null where id = live.id;
    prev := live.stripe_checkout_session_id;
  end if;

  select count(*)::int into taken from public.workshop_bookings b
  where b.workshop_id = w.id
    and (b.status = 'confirmee' or (b.status = 'en_attente' and b.hold_expires_at > now()));
  if taken >= w.capacity then
    raise exception 'complet' using errcode = 'P0001';
  end if;

  insert into public.workshop_bookings (workshop_id, user_id, status, hold_expires_at, amount_cents)
  values (w.id, p_user_id, 'en_attente', now() + make_interval(mins => greatest(1, p_minutes)), w.price_cents)
  returning id into booking_id;
  previous_session := prev;
  return next;
end;
$$;

-- Paiement reçu : confirme la place. Si la réservation avait expiré entre
-- temps, on la reprend seulement s'il reste une place ; sinon elle reste
-- annulée (l'équipe rembourse) et la fonction renvoie false.
create or replace function public.confirm_workshop_booking(p_booking_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.workshop_bookings;
  w public.workshops;
  taken integer;
begin
  select * into b from public.workshop_bookings where id = p_booking_id;
  if not found then return false; end if;
  if b.status = 'confirmee' then return true; end if;
  select * into w from public.workshops where id = b.workshop_id for update;
  select * into b from public.workshop_bookings where id = p_booking_id for update;

  if b.status = 'en_attente' and b.hold_expires_at > now() then
    update public.workshop_bookings set status = 'confirmee', confirmed_at = now(), hold_expires_at = null where id = b.id;
    return true;
  end if;
  -- Hors délai : une place est-elle encore libre ? (cette réservation exclue)
  select count(*)::int into taken from public.workshop_bookings x
  where x.workshop_id = w.id and x.id <> b.id
    and (x.status = 'confirmee' or (x.status = 'en_attente' and x.hold_expires_at > now()));
  if taken < w.capacity and w.status = 'publie'
     and not exists (select 1 from public.workshop_bookings x
                     where x.workshop_id = w.id and x.user_id = b.user_id and x.id <> b.id and x.status <> 'annulee') then
    update public.workshop_bookings set status = 'confirmee', confirmed_at = now(), hold_expires_at = null where id = b.id;
    return true;
  end if;
  update public.workshop_bookings set status = 'annulee', hold_expires_at = null where id = b.id;
  return false;
end;
$$;

revoke all on function public.hold_workshop_seat(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.confirm_workshop_booking(uuid) from public, anon, authenticated;
grant execute on function public.hold_workshop_seat(uuid, uuid, integer) to service_role;
grant execute on function public.confirm_workshop_booking(uuid) to service_role;

-- ---------------------------------------------------------------------
-- 4. « Quel moment vous arrange ? » quand aucune date n'est prévue
-- ---------------------------------------------------------------------
create table public.creneaux_souhaites (
  id              uuid primary key default gen_random_uuid(),
  creneau         text not null check (creneau in ('vendredi-apres-midi', 'vendredi-soir', 'lundi-soir')),
  email           text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  formation_id    uuid references public.formations (id) on delete set null,
  user_id         uuid references public.profiles (id) on delete set null,
  consentement_le timestamptz not null default now(),
  created_at      timestamptz not null default now()
);
create unique index creneaux_souhaites_unique_idx
  on public.creneaux_souhaites (creneau, lower(email), coalesce(formation_id, '00000000-0000-0000-0000-000000000000'::uuid));

alter table public.creneaux_souhaites enable row level security;
create policy "créneaux souhaités : équipe"
  on public.creneaux_souhaites for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.creneaux_souhaites from anon;
