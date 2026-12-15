/* Texte d'un message, avec ses adresses web rendues cliquables. Aucun
   HTML n'est interprété : seuls les liens http(s) deviennent des <a>. */

const URL_RE = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'’»]/g;

export function RichText({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(text.slice(last, i));
    parts.push(
      <a
        key={i}
        href={m[0]}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className="font-medium text-blue underline decoration-blue/30 underline-offset-2 hover:decoration-blue"
      >
        {m[0]}
      </a>,
    );
    last = i + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
