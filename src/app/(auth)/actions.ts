"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/env";
import { isPwnedPassword, PWNED_MESSAGE } from "@/lib/pwned";
import { NEXT_COOKIE, REFERRAL_COOKIE, safeNext } from "@/lib/redirect";

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Valeurs à remettre dans le formulaire après une erreur. */
  values?: Record<string, string>;
  /** Proposer de renvoyer l'email de confirmation. */
  canResend?: boolean;
};

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return siteUrl(host ? `${proto}://${host}` : undefined);
}

/**
 * Le lien envoyé par email peut être ouvert depuis un autre onglet, voire
 * un autre appareil : la page de retour est donc gardée dans un cookie
 * en plus de l'URL, et relue par /auth/confirm.
 */
async function rememberNext(next: string) {
  (await cookies()).set(NEXT_COOKIE, next, {
    maxAge: 60 * 60,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

/** Messages Supabase → français clair, sans jargon. */
function frenchAuthError(code: string | undefined, fallback: string): string {
  switch (code) {
    case "invalid_credentials":
      return "Email ou mot de passe incorrect.";
    case "email_not_confirmed":
      return "Votre adresse n'est pas encore confirmée. Ouvrez le lien reçu par email à l'inscription.";
    case "weak_password":
      return "Mot de passe trop faible : 8 caractères minimum, avec des lettres et des chiffres.";
    case "same_password":
      return "Le nouveau mot de passe doit être différent de l'ancien.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Trop de tentatives rapprochées. Patientez une minute avant de réessayer.";
    case "signup_disabled":
      return "Les inscriptions sont momentanément fermées.";
    case "user_banned":
      return "Ce compte est suspendu. Contactez-nous.";
    default:
      return fallback;
  }
}

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Indiquez votre email.")
  .email("Cette adresse email ne semble pas valide.");

const password = z
  .string()
  .min(8, "8 caractères minimum.")
  .max(72, "72 caractères maximum.")
  .regex(/[A-Za-zÀ-ÿ]/, "Ajoutez au moins une lettre.")
  .regex(/\d/, "Ajoutez au moins un chiffre.");

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

// ---------------------------------------------------------------------
// Connexion par mot de passe
// ---------------------------------------------------------------------
export async function signInWithPassword(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ email, password: z.string().min(1, "Indiquez votre mot de passe.") })
    .safeParse({ email: formData.get("email"), password: formData.get("password") });
  const values = { email: String(formData.get("email") ?? "") };

  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrors(parsed.error), values };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return {
      status: "error",
      message: frenchAuthError(error.code, "Connexion impossible pour le moment. Réessayez."),
      canResend: error.code === "email_not_confirmed",
      values,
    };
  }

  redirect(safeNext(String(formData.get("suite") ?? "")));
}

// ---------------------------------------------------------------------
// Lien magique
// ---------------------------------------------------------------------
export async function sendMagicLink(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(formData.get("email"));
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) {
    return { status: "error", fieldErrors: { email: parsed.error.issues[0].message }, values };
  }

  const next = safeNext(String(formData.get("suite") ?? ""));
  await rememberNext(next);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      // Le lien magique sert à SE CONNECTER : il ne crée pas de compte.
      // L'inscription passe par le formulaire complet.
      shouldCreateUser: false,
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });

  // Même réponse que le compte existe ou non : on ne laisse pas deviner
  // qui est inscrit. Seule la limite d'envoi est signalée.
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { status: "error", message: frenchAuthError(error.code, ""), values };
  }

  return {
    status: "success",
    message: `Si un compte existe pour ${parsed.data}, un lien de connexion vient d'y être envoyé. Il est valable une heure.`,
    values,
  };
}

// ---------------------------------------------------------------------
// Renvoyer l'email de confirmation
// ---------------------------------------------------------------------
export async function resendConfirmation(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(formData.get("email"));
  if (!parsed.success) return { status: "error", message: "Adresse email invalide." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data,
    options: { emailRedirectTo: `${await origin()}/auth/confirm?next=/` },
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { status: "error", message: frenchAuthError(error.code, "") };
  }
  return { status: "success", message: "C'est renvoyé. Pensez à regarder dans les indésirables." };
}

// ---------------------------------------------------------------------
// Inscription
// ---------------------------------------------------------------------
const signUpSchema = z.object({
  first_name: z.string().trim().min(1, "Indiquez votre prénom.").max(80),
  last_name: z.string().trim().min(1, "Indiquez votre nom.").max(80),
  company: z.string().trim().max(160).optional().default(""),
  email,
  password,
  referral_code: z
    .string()
    .trim()
    .toUpperCase()
    .max(20)
    .regex(/^([A-Z0-9-]{3,20})?$/, "Ce code ne ressemble pas à un code de parrainage.")
    .optional()
    .default(""),
});

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(
    ["first_name", "last_name", "company", "email", "password", "referral_code"].map((k) => [
      k,
      formData.get(k) ?? undefined,
    ]),
  );
  const values = Object.fromEntries(
    Object.entries(raw)
      .filter(([k, v]) => k !== "password" && typeof v === "string")
      .map(([k, v]) => [k, String(v)]),
  );

  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrors(parsed.error), values };
  }
  const data = parsed.data;

  // Un mot de passe déjà paru dans une fuite est refusé (voir lib/pwned).
  if (await isPwnedPassword(data.password)) {
    return { status: "error", fieldErrors: { password: PWNED_MESSAGE }, values };
  }

  // Un code mal recopié est fréquent : mieux vaut le dire tout de suite
  // que de priver le parrain de sa récompense sans que personne le sache.
  if (data.referral_code) {
    const admin = createAdminClient();
    if (admin) {
      const { data: referrer } = await admin
        .from("profiles")
        .select("id")
        .eq("referral_code", data.referral_code)
        .maybeSingle();
      if (!referrer) {
        return {
          status: "error",
          fieldErrors: {
            referral_code: "Code inconnu. Vérifiez-le auprès de votre parrain, ou laissez le champ vide.",
          },
          values,
        };
      }
    }
  }

  const supabase = await createClient();

  // Inscription directe, sans email de confirmation : tant qu'aucun
  // service d'envoi (SMTP) n'est branché dans Supabase, l'email ne
  // partirait qu'à l'équipe. Le serveur crée donc le compte déjà
  // confirmé (clé secrète), puis ouvre la session tout de suite.
  const admin = createAdminClient();
  if (admin) {
    const { error: createError } = await admin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        first_name: data.first_name,
        last_name: data.last_name,
        company: data.company,
        referral_code: data.referral_code,
      },
    });
    if (createError) {
      const exists =
        createError.code === "email_exists" ||
        createError.code === "user_already_exists" ||
        /already/i.test(createError.message);
      if (exists) {
        return {
          status: "error",
          fieldErrors: { email: "Cette adresse a déjà un compte. Connectez-vous avec votre mot de passe." },
          values,
        };
      }
      console.error("inscription", createError.code, createError.message);
      return {
        status: "error",
        message: frenchAuthError(createError.code, "L'inscription n'a pas abouti. Réessayez dans un instant."),
        fieldErrors:
          createError.code === "weak_password" ? { password: frenchAuthError(createError.code, "") } : undefined,
        values,
      };
    }

    (await cookies()).delete(REFERRAL_COOKIE);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (signInError) {
      console.error("connexion après inscription", signInError.code, signInError.message);
      redirect("/connexion");
    }
    redirect("/");
  }

  // Sans clé secrète : inscription classique, confirmée par email.
  const { data: result, error } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: {
      emailRedirectTo: `${await origin()}/auth/confirm?next=/`,
      data: {
        first_name: data.first_name,
        last_name: data.last_name,
        company: data.company,
        referral_code: data.referral_code,
      },
    },
  });

  if (error) {
    return {
      status: "error",
      message: frenchAuthError(error.code, "L'inscription n'a pas abouti. Réessayez dans un instant."),
      fieldErrors: error.code === "weak_password" ? { password: frenchAuthError(error.code, "") } : undefined,
      values,
    };
  }

  (await cookies()).delete(REFERRAL_COOKIE);

  // Confirmation par email désactivée dans Supabase : la session est
  // ouverte tout de suite.
  if (result.session) redirect("/");

  // Sinon (cas normal) : on attend le clic dans l'email. Supabase répond
  // de la même façon si l'adresse est déjà inscrite — on ne le révèle pas.
  return {
    status: "success",
    message: data.email,
    values,
  };
}

// ---------------------------------------------------------------------
// Mot de passe oublié → email → /nouveau-mot-de-passe
// ---------------------------------------------------------------------
export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(formData.get("email"));
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) {
    return { status: "error", fieldErrors: { email: parsed.error.issues[0].message }, values };
  }

  await rememberNext("/nouveau-mot-de-passe");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await origin()}/auth/confirm?next=/nouveau-mot-de-passe`,
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { status: "error", message: frenchAuthError(error.code, ""), values };
  }

  return {
    status: "success",
    message: `Si un compte existe pour ${parsed.data}, vous allez recevoir un lien pour choisir un nouveau mot de passe.`,
    values,
  };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ password, confirm: z.string() })
    .refine((v) => v.password === v.confirm, {
      path: ["confirm"],
      message: "Les deux mots de passe ne correspondent pas.",
    })
    .safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });

  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error) };
  if (await isPwnedPassword(parsed.data.password)) {
    return { status: "error", fieldErrors: { password: PWNED_MESSAGE } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) {
    return {
      status: "error",
      message: "Le lien a expiré. Redemandez-en un depuis « Mot de passe oublié ».",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      status: "error",
      message: frenchAuthError(error.code, "Le mot de passe n'a pas pu être changé. Réessayez."),
    };
  }

  redirect("/?bienvenue=mot-de-passe");
}
