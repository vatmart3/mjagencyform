/**
 * Formations d'essai (slug « essai-… ») : cachées du catalogue et d'« À
 * propos », accessibles par leur adresse. Elles se paient TOUJOURS dans
 * l'environnement de test de Stripe (fausse carte 4242…), jamais avec de
 * l'argent réel : Stripe interdit les essais avec une vraie carte.
 */
export const isTestSlug = (slug: string) => slug.startsWith("essai-");
