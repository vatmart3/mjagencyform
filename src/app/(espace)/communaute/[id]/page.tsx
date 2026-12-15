import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/espace/Avatar";
import { ConfirmButton } from "@/components/espace/ConfirmButton";
import { Icon } from "@/components/espace/Icon";
import { PostImages } from "@/components/espace/PostImages";
import { PostFiles, PostVideos } from "@/components/espace/PostMedia";
import { ReplyForm } from "@/components/espace/ReplyForm";
import { RichText } from "@/components/espace/RichText";
import { SpaceCard } from "@/components/espace/SpaceCard";
import { WelcomeSign } from "@/components/espace/WelcomeCard";
import { requireProfile } from "@/lib/auth";
import { ago, CATEGORIES, displayName, getArrivals, getPost } from "@/lib/community";
import { siteUrl } from "@/lib/env";
import { deletePost, deleteReply, setPinned } from "../actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/communaute/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return { title: "Communauté" };
  const data = await getPost(id);
  return { title: data?.post.title ?? "Communauté" };
}

export default async function PostPage({ params }: PageProps<"/communaute/[id]">) {
  const profile = await requireProfile();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const data = await getPost(id);
  if (!data) notFound();
  const { post, replies } = data;
  const [arrival] =
    post.category === "bienvenue" ? await getArrivals({ me: profile.id, limit: 1, postId: post.id }) : [];

  const isAdmin = profile.role === "admin";
  const canDeletePost = isAdmin || post.author_id === profile.id;
  const me = {
    id: profile.id,
    first_name: profile.first_name || "Membre",
    last_initial: profile.last_name ? `${profile.last_name.charAt(0)}.` : "",
    role: profile.role,
    level_rank: 0,
  };
  const iconBtn =
    "grid size-9 place-items-center rounded-full text-faint transition hover:bg-mist hover:text-ink active:scale-95";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <Link
          href="/"
          className="mb-1 -mt-1.5 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-blue hover:underline"
        >
          <Icon name="left" size={16} />
          Communauté
        </Link>

        <article className="rise rounded-[22px] bg-white p-6 shadow-[0_0_0_1px_#ececf0,0_8px_24px_-10px_rgb(0_0_0/0.08)]">
          <div className="flex items-center gap-3">
            <Avatar member={post.author} size="lg" />
            <div className="min-w-0 flex-1 leading-[1.3]">
              <b className="text-[15px]">{displayName(post.author)}</b>
              {post.author.role === "admin" && (
                <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Équipe</span>
              )}
              <span className="block truncate text-[13px] text-faint">
                {post.author.headline ? `${post.author.headline} · ` : ""}
                {ago(post.created_at)} · {CATEGORIES[post.category]}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {post.is_pinned && !isAdmin && (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
                  <Icon name="pinned" size={16} />
                  Épinglé
                </span>
              )}
              {isAdmin && (
                <form action={setPinned.bind(null, post.id, !post.is_pinned)}>
                  <button
                    type="submit"
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition active:scale-95 ${
                      post.is_pinned ? "bg-ink text-white" : "bg-mist text-ink hover:bg-[#ebebef]"
                    }`}
                  >
                    <Icon name="pinned" size={16} />
                    {post.is_pinned ? "Épinglé" : "Épingler"}
                  </button>
                </form>
              )}
              {canDeletePost && (
                <form action={deletePost.bind(null, post.id)}>
                  <ConfirmButton
                    question="Supprimer ce message et ses commentaires ?"
                    label="Supprimer le message"
                    className={iconBtn}
                  >
                    <Icon name="trash" size={18} />
                  </ConfirmButton>
                </form>
              )}
            </div>
          </div>

          <h1 className="mt-4 mb-2 text-[clamp(1.35rem,2.4vw,1.6rem)] leading-[1.25] font-semibold">{post.title}</h1>
          {post.body && (
            <p className="text-[16px] leading-relaxed whitespace-pre-line text-ink-soft [overflow-wrap:anywhere]">
              <RichText text={post.body} />
            </p>
          )}
          <PostImages paths={post.images} />
          <PostVideos text={post.body} />
          <PostFiles files={post.files} />
          {arrival && <WelcomeSign arrival={arrival} />}

          <section aria-label="Commentaires" className="mt-6 grid gap-3 border-t border-[#f0f0f3] pt-5">
            {replies.length === 0 && (
              <p className="text-[14px] text-muted">
                Pas encore de commentaire.
                {post.category === "questions" ? " L’équipe répond à chaque question." : ""}
              </p>
            )}
            {replies.map((r) => {
              const team = r.author.role === "admin";
              const canDelete = isAdmin || r.author_id === profile.id;
              return (
                <div key={r.id} className="group flex items-start gap-2.5">
                  <Avatar member={r.author} size="sm" />
                  <div
                    className={`min-w-0 flex-1 rounded-2xl px-3.5 py-2.5 text-[15px] ${team ? "bg-blue-soft" : "bg-mist"}`}
                  >
                    <div className="flex items-baseline gap-2">
                      <b className="text-[14px]">{displayName(r.author)}</b>
                      {team && (
                        <span className="rounded-full bg-white/70 px-2 py-px text-[11px] font-semibold text-blue-deep">
                          Équipe
                        </span>
                      )}
                      <time dateTime={r.created_at} className="text-[12px] text-faint">
                        {ago(r.created_at)}
                      </time>
                      {canDelete && (
                        <form action={deleteReply.bind(null, r.id, post.id)} className="ml-auto">
                          <ConfirmButton
                            question="Supprimer ce commentaire ?"
                            label="Supprimer le commentaire"
                            className="-m-2 grid size-11 place-items-center rounded-full text-faint opacity-60 transition group-hover:opacity-100 hover:bg-white hover:text-ink"
                          >
                            <Icon name="trash" size={15} />
                          </ConfirmButton>
                        </form>
                      )}
                    </div>
                    {r.body && (
                      <p className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]">
                        <RichText text={r.body} />
                      </p>
                    )}
                    <PostImages paths={r.images} variant="reply" />
                    <PostVideos text={r.body} variant="reply" />
                    <PostFiles files={r.files} variant="reply" />
                  </div>
                </div>
              );
            })}
            <ReplyForm postId={post.id} me={me} />
          </section>
        </article>
      </div>

      <SpaceCard
        isAdmin={isAdmin}
        inviteUrl={`${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`}
      />
    </div>
  );
}
