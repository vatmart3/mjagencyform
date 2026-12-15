import type { Metadata } from "next";
import Link from "next/link";
import { FeedImages } from "@/components/espace/PostImages";
import { Avatar } from "@/components/espace/Avatar";
import { Composer } from "@/components/espace/Composer";
import { Icon } from "@/components/espace/Icon";
import { FeedMedia } from "@/components/espace/PostMedia";
import { SpaceCard } from "@/components/espace/SpaceCard";
import { WelcomeCard } from "@/components/espace/WelcomeCard";
import { Notice } from "@/components/ui/Notice";
import { requireProfile } from "@/lib/auth";
import {
  ago,
  CATEGORIES,
  cleanSearch,
  displayName,
  getArrivals,
  getFeed,
  getNextEvent,
  isCategory,
  upcoming,
  type FeedItem,
} from "@/lib/community";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = { title: "Communauté" };

const FILTERS = [
  ["tout", "Tous"],
  ["questions", "Questions"],
  ["reussites", "Réussites"],
  ["annonces", "Annonces"],
  ["bienvenue", "Nouveaux"],
] as const;

export default async function CommunautePage({ searchParams }: PageProps<"/">) {
  const profile = await requireProfile();
  const sp = await searchParams;
  const category = isCategory(sp.cat) ? sp.cat : null;
  const q = cleanSearch(typeof sp.q === "string" ? sp.q : undefined);
  const isAdmin = profile.role === "admin";

  // Les arrivées : trois dans le fil complet, toutes sous « Nouveaux ».
  const onlyArrivals = category === "bienvenue";
  const withArrivals = !q && (!category || onlyArrivals);
  const [{ items, counts }, next, arrivals] = await Promise.all([
    getFeed({ category, q }),
    getNextEvent(),
    withArrivals ? getArrivals({ me: profile.id, limit: onlyArrivals ? 60 : 3 }) : [],
  ]);
  const posts = onlyArrivals && !q ? [] : items;
  // Leur carte se range à la date de la plus récente, sous les épinglés.
  const slot = posts.findIndex((p) => !p.is_pinned && p.created_at < (arrivals[0]?.createdAt ?? ""));
  const at = slot === -1 ? posts.length : slot;

  const me = {
    id: profile.id,
    first_name: profile.first_name || "Membre",
    last_initial: profile.last_name ? `${profile.last_name.charAt(0)}.` : "",
    role: profile.role,
    level_rank: 0,
  };
  const filterHref = (key: string) => {
    const p = new URLSearchParams();
    if (key !== "tout") p.set("cat", key);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        {sp.bienvenue === "inscription" && (
          <Notice tone="success" className="mb-5">
            Votre adresse est confirmée : bienvenue dans la communauté MJ FORM !
          </Notice>
        )}
        {sp.bienvenue === "mot-de-passe" && (
          <Notice tone="success" className="mb-5">
            Votre nouveau mot de passe est enregistré.
          </Notice>
        )}

        <form action="/" role="search" className="mb-4 md:hidden">
          <label className="flex h-11 items-center gap-2.5 rounded-xl bg-white px-3.5 text-faint shadow-[0_0_0_1px_#ececf0] focus-within:shadow-[0_0_0_2px_var(--color-blue)]">
            <Icon name="search" size={20} />
            <span className="sr-only">Rechercher dans la communauté</span>
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Rechercher dans la communauté"
              className="h-10 w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-faint"
            />
          </label>
        </form>

        <Composer me={me} isAdmin={isAdmin} />

        {next && (
          <Link
            href="/calendrier"
            className="group flex w-full flex-wrap items-center justify-center gap-2.5 px-2 py-[18px] text-center text-[15px] text-ink-soft"
          >
            <Icon name={next.kind === "atelier" ? "pin" : "live"} size={20} />
            <b className="text-ink transition-colors group-hover:text-blue">{next.title}</b>
            <span>
              {next.kind === "atelier" ? "a lieu" : "est"} {upcoming(next.startsAt)}
              {next.kind === "atelier" ? ` à ${next.place ?? "Sète"}` : " en ligne"}
            </span>
          </Link>
        )}

        <nav aria-label="Filtrer les messages" className={`flex flex-wrap gap-2 ${next ? "" : "mt-5"}`}>
          {FILTERS.map(([key, label]) => {
            const active = (category ?? "tout") === key;
            return (
              <Link
                key={key}
                href={filterHref(key)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition ${
                  active ? "bg-ink text-white" : "bg-white text-ink-soft shadow-[0_0_0_1px_#e5e5ea] hover:text-ink hover:shadow-[0_0_0_1px_#c7c7cc]"
                }`}
              >
                {label}
                <small className="text-[13px] opacity-60">{counts[key]}</small>
              </Link>
            );
          })}
        </nav>

        {q && (
          <p className="mt-4 text-[14px] text-muted">
            {items.length} résultat{items.length > 1 ? "s" : ""} pour « {q} » ·{" "}
            <Link href={category ? `/?cat=${category}` : "/"} className="font-semibold text-blue hover:underline">
              Effacer la recherche
            </Link>
          </p>
        )}

        <div className="mt-4 grid gap-3.5">
          {posts.slice(0, at).map((p, i) => (
            <PostCard key={p.id} post={p} index={i} />
          ))}
          {arrivals.length > 0 && (
            <WelcomeCard arrivals={arrivals} more={onlyArrivals ? 0 : counts.bienvenue - arrivals.length} />
          )}
          {posts.slice(at).map((p, i) => (
            <PostCard key={p.id} post={p} index={at + i + 1} />
          ))}
          {posts.length === 0 && arrivals.length === 0 && <Empty searching={Boolean(q)} category={category} />}
        </div>
      </div>

      <SpaceCard
        isAdmin={isAdmin}
        inviteUrl={`${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`}
      />
    </div>
  );
}

function PostCard({ post, index }: { post: FeedItem; index: number }) {
  let status: React.ReactNode = null;
  if (post.lastReplyAt) {
    status = (
      <span className="font-medium text-blue">
        {post.answeredByTeam && post.category === "questions" ? "Répondu par l’équipe · " : "Dernier commentaire "}
        {ago(post.lastReplyAt)}
      </span>
    );
  } else if (post.category === "questions") {
    status = <span>En attente de réponse</span>;
  }

  return (
    <Link
      href={`/communaute/${post.id}`}
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
      className={`rise block rounded-[22px] bg-white px-[22px] py-5 transition-[box-shadow,transform] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 ${
        post.is_pinned
          ? "shadow-[0_0_0_1.5px_rgb(0_113_227/0.45),0_10px_28px_-12px_rgb(0_113_227/0.3)]"
          : "shadow-[0_0_0_1px_#ececf0,0_8px_24px_-10px_rgb(0_0_0/0.08)] hover:shadow-[0_0_0_1px_#e5e5ea,0_22px_44px_-16px_rgb(0_0_0/0.2)]"
      }`}
    >
      <div className="flex items-center gap-3">
        <Avatar member={post.author} size="lg" />
        <div className="min-w-0 flex-1 leading-[1.3]">
          <b className="text-[15px]">{displayName(post.author)}</b>
          <span className="block truncate text-[13px] text-faint">
            {ago(post.created_at)} · {CATEGORIES[post.category]}
          </span>
        </div>
        {post.is_pinned && (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap">
            <Icon name="pinned" size={16} />
            Épinglé
          </span>
        )}
      </div>
      <h3 className="mt-3.5 mb-1.5 text-[18px] leading-[1.3] font-semibold">{post.title}</h3>
      {post.body && <p className="line-clamp-2 text-[15px] whitespace-pre-line text-ink-soft">{post.body}</p>}
      <FeedImages paths={post.images} />
      <FeedMedia text={post.body} hasImages={post.images.length > 0} files={post.files} />
      <div className="mt-3.5 flex flex-wrap items-center gap-3.5 text-[14px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="bubble" size={18} />
          {post.replyCount}
        </span>
        {post.repliers.length > 0 && (
          <span className="flex pl-2">
            {post.repliers.map((m) => (
              <span key={m.id} className="-ml-2">
                <Avatar member={m} size="xs" badge={false} ring />
              </span>
            ))}
          </span>
        )}
        {status}
      </div>
    </Link>
  );
}

function Empty({ searching, category }: { searching: boolean; category: string | null }) {
  return (
    <div className="rounded-[22px] bg-white px-6 py-12 text-center shadow-[0_0_0_1px_#ececf0]">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-blue-soft text-blue">
        <Icon name="communaute" size={26} />
      </span>
      <h2 className="mt-4 text-[19px] font-semibold">
        {searching ? "Aucun message ne correspond." : "La communauté démarre ici."}
      </h2>
      <p className="mx-auto mt-2 max-w-[32em] text-[15px] text-muted">
        {searching
          ? "Essayez un autre mot, ou posez directement votre question : l’équipe y répond."
          : category === "reussites"
            ? "Partagez la première réussite : un texte écrit plus vite, une fiche produit, une vente."
            : category === "bienvenue"
              ? "Chaque nouveau membre apparaîtra ici dès son inscription."
              : "Posez la première question : Jérémy et Matheis répondent à chacune."}
      </p>
    </div>
  );
}
