/* Mémoire des derniers enregistrements faits dans cet onglet.

   Une section déjà ouverte se réaffiche pendant 30 s sans repasser par le
   serveur (voir staleTimes dans next.config.ts). Une réponse, une note
   ou une position de vidéo enregistrée entre-temps serait alors affichée
   dans son ancien état : chaque champ relit d'abord sa dernière valeur
   ici. La mémoire disparaît avec l'onglet ; le serveur reste la référence. */

const memory = new Map<string, unknown>();

export function remember(key: string, value: unknown) {
  memory.set(key, value);
}

export function recall<T>(key: string, fallback: T): T {
  return memory.has(key) ? (memory.get(key) as T) : fallback;
}
