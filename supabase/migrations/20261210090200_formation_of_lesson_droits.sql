-- formation_of_lesson : réservée aux membres connectés, comme les autres
-- fonctions d'accès (les nouvelles fonctions reçoivent EXECUTE pour tous
-- par défaut).
revoke all on function public.formation_of_lesson(uuid) from anon, public;
grant execute on function public.formation_of_lesson(uuid) to authenticated;
