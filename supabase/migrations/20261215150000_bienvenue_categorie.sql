-- Nouvelle catégorie de message : l'arrivée d'un membre.
-- Seule dans son fichier : Postgres n'accepte pas qu'une valeur d'enum
-- soit utilisée dans la transaction qui la crée.
alter type public.post_category add value if not exists 'bienvenue';
