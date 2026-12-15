-- =====================================================================
-- Le mot d'accueil des arrivées : 5 textes au prénom du membre
-- =====================================================================
-- Remplace seulement la fonction qui écrit l'annonce (les déclencheurs,
-- la règle anti-fausse arrivée et les bonjours ne changent pas). Le texte
-- suit le numéro de membre : deux arrivées de suite n'ont jamais le même.

create or replace function public.publish_welcome()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first text;
  v_no    integer;
  -- Le texte de la publication. Ils tournent avec le numéro de membre :
  -- deux arrivées de suite n'ont jamais le même.
  v_mots  constant text[] := array[
    'Bienvenue {prenom}, on vous attendait ! 👋 Dites-nous en commentaire quel est votre métier et ce que vous aimeriez faire avec l’IA.',
    'Bienvenue {prenom} ! 🙌 Ici, aucune question n’est bête : posez la première quand vous voulez, on vous répond.',
    'Bienvenue {prenom} ! ☕ Le café est prêt, l’IA aussi. Racontez-nous votre activité, on vous dira par où commencer.',
    'Bienvenue {prenom}, votre place était réservée ! ✨ Faites un tour dans la Salle de classe, puis dites-nous ce qui vous tente.',
    'Bienvenue {prenom} ! 🚀 Vous venez de prendre de l’avance. Quelle tâche vous fait perdre le plus de temps en ce moment ?'
  ];
begin
  select first_name into v_first
    from public.profiles where id = new.id and role = 'stagiaire';
  if coalesce(v_first, '') = '' then
    return new;
  end if;

  -- Deux inscriptions à la même seconde ne prennent pas le même numéro.
  perform pg_advisory_xact_lock(hashtext('mjform.bienvenue'));
  select greatest(
           (select count(*) from public.profiles where role = 'stagiaire'),
           coalesce((select max(member_no) from public.posts), 0) + 1)
    into v_no;

  insert into public.posts (author_id, category, title, body, member_no)
  values (new.id, 'bienvenue', v_first || ' rejoint MJ FORM',
          replace(v_mots[v_no % array_length(v_mots, 1) + 1], '{prenom}', v_first), v_no)
  on conflict do nothing;
  return new;
exception when others then
  -- Une annonce ratée ne doit JAMAIS empêcher quelqu'un de s'inscrire.
  raise warning 'bienvenue non publiée pour % : %', new.id, sqlerrm;
  return new;
end;
$$;

revoke all on function public.publish_welcome() from anon, authenticated, public;
