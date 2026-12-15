"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { updateIntro } from "@/app/(espace)/membres/actions";
import { updateIdentity } from "@/app/(espace)/profil/actions";
import { Icon } from "@/components/espace/Icon";
import { BTN_PRIMARY, BTN_SECONDARY, CARD, FIELD, LABEL } from "@/components/espace/profil-ui";

type Values = { first_name: string; last_name: string; company: string; headline: string; bio: string };

const BIO_MAX = 280;

function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 px-5 py-6 sm:px-6 md:grid-cols-[220px_1fr] md:gap-8">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{hint}</p>
      </div>
      <div className="grid min-w-0 gap-4">{children}</div>
    </div>
  );
}

/** Identité et présentation dans un seul formulaire, un seul bouton
    « Enregistrer », actif seulement quand quelque chose a changé. */
export function ProfileForm({ initial, email }: { initial: Values; email: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const dirty = (Object.keys(v) as (keyof Values)[]).some((k) => v[k].trim() !== saved[k].trim());

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setV((cur) => ({ ...cur, [k]: e.target.value }));
    setMsg(null);
  };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dirty || pending) return;
    setPending(true);
    setMsg(null);
    const fd = new FormData(e.currentTarget);
    try {
      const [a, b] = await Promise.all([
        updateIdentity({ status: "idle" }, fd),
        updateIntro({ status: "idle" }, fd),
      ]);
      const failed = [a, b].find((r) => r.status === "error");
      if (failed) {
        setMsg({ tone: "error", text: failed.message ?? "L’enregistrement a échoué. Réessayez." });
        return;
      }
      const clean = { ...v, first_name: v.first_name.trim(), last_name: v.last_name.trim(), company: v.company.trim(), headline: v.headline.trim(), bio: v.bio.trim() };
      setSaved(clean);
      setV(clean);
      setMsg({ tone: "ok", text: "Modifications enregistrées" });
      router.refresh();
    } catch {
      setMsg({ tone: "error", text: "L’enregistrement a échoué. Vérifiez votre connexion." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className={CARD}>
      <div className="divide-y divide-line">
        <Row title="Identité" hint="Les membres voient votre prénom et l’initiale de votre nom.">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={LABEL}>
              Prénom
              <input name="first_name" value={v.first_name} onChange={set("first_name")} required maxLength={80} autoComplete="given-name" className={FIELD} />
            </label>
            <label className={LABEL}>
              Nom
              <input name="last_name" value={v.last_name} onChange={set("last_name")} required maxLength={80} autoComplete="family-name" className={FIELD} />
            </label>
          </div>
          <label className={LABEL}>
            Entreprise
            <input name="company" value={v.company} onChange={set("company")} maxLength={160} autoComplete="organization" aria-describedby="company-hint" className={FIELD} />
            <span id="company-hint" className="text-[12.5px] font-normal text-faint">
              Facultatif. Jamais affichée aux autres membres.
            </span>
          </label>
          <div className={LABEL}>
            <span>Email</span>
            <p className="flex h-11 min-w-0 items-center gap-2 rounded-[10px] border border-line bg-mist px-3.5 text-[15px] font-normal text-muted">
              <span className="truncate">{email}</span>
              <span className="ml-auto inline-flex flex-none items-center gap-1 text-[12px] text-faint" title="Non modifiable">
                <Icon name="lock" size={14} />
                <span className="sr-only sm:not-sr-only">Non modifiable</span>
              </span>
            </p>
          </div>
        </Row>

        <Row title="Présentation" hint="Visible par les membres dans l’onglet Membres.">
          <label className={LABEL}>
            Votre métier
            <input name="headline" value={v.headline} onChange={set("headline")} maxLength={80} placeholder="Fleuriste · Sète" className={FIELD} />
          </label>
          <label className={LABEL}>
            <span className="flex items-baseline justify-between gap-3">
              Quelques mots sur vous
              <span className={`text-[12px] font-normal tabular-nums ${v.bio.length > BIO_MAX - 20 ? "text-ink-soft" : "text-faint"}`}>
                {v.bio.length}/{BIO_MAX}
              </span>
            </span>
            <textarea
              name="bio"
              value={v.bio}
              onChange={set("bio")}
              maxLength={BIO_MAX}
              rows={4}
              placeholder="Votre activité, ce que vous aimeriez faire avec l’IA…"
              className={`${FIELD} h-auto resize-y py-2.5 leading-relaxed`}
            />
          </label>
        </Row>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-line bg-cloud px-5 py-3.5 sm:px-6">
        <p
          role={msg?.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`mr-auto inline-flex items-center gap-1.5 text-[13px] ${
            msg?.tone === "error" ? "text-danger" : msg ? "text-success" : "text-muted"
          }`}
        >
          {msg?.tone === "ok" && <Icon name="check" size={16} />}
          {msg ? msg.text : dirty ? "Modifications non enregistrées" : ""}
        </p>
        {dirty && !pending && (
          <button type="button" className={BTN_SECONDARY} onClick={() => (setV(saved), setMsg(null))}>
            Annuler
          </button>
        )}
        <button type="submit" disabled={!dirty || pending} className={BTN_PRIMARY}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
