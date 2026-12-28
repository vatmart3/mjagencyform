"use server";

import { requireAdmin } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { checkStripeLink } from "@/lib/stripe";
import { readCatalogue, sendCatalogue, type CatalogueResult } from "@/lib/stripe-catalogue";

export type LinkState = { ok: boolean; message: string; at: string } | null;

/** Teste la clé Stripe réelle sans paiement (page ouverte puis refermée). */
export async function verifyLink(): Promise<LinkState> {
  await requireAdmin();
  return { ...(await checkStripeLink(siteUrl())), at: new Date().toISOString() };
}

export type FillState = CatalogueResult | null;

/** Envoie formations et packs publiés dans le compte Stripe réel. */
export async function fillCatalogue(): Promise<FillState> {
  await requireAdmin();
  return sendCatalogue(await readCatalogue());
}
