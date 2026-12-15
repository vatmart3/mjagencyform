import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/components/legal/LegalDoc";
import { EDITEUR } from "@/lib/legal";

export const metadata: Metadata = { title: "Mentions légales" };

const mail = <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>;

export default function MentionsLegalesPage() {
  return (
    <LegalDoc
      title="Mentions légales"
      updated="16 décembre 2026"
      intro={
        <p className="!mt-0">
          L’Espace MJ FORM est la plateforme de formation en ligne de MJ FORM, la marque de formations à
          l’intelligence artificielle de {EDITEUR.nom}.
        </p>
      }
      sections={[
        {
          id: "editeur",
          title: "Éditeur de la plateforme",
          body: (
            <dl>
              <dt>Dénomination</dt>
              <dd>
                {EDITEUR.nom} — marque {EDITEUR.marque}
              </dd>
              <dt>Forme juridique</dt>
              <dd>{EDITEUR.forme}</dd>
              <dt>Siège social</dt>
              <dd>{EDITEUR.siege}</dd>
              <dt>Atelier</dt>
              <dd>{EDITEUR.atelier}</dd>
              <dt>SIRET</dt>
              <dd>{EDITEUR.siret}</dd>
              <dt>Immatriculation</dt>
              <dd>
                SIREN {EDITEUR.siren}, inscrite au {EDITEUR.registre}
              </dd>
              <dt>TVA</dt>
              <dd>{EDITEUR.tva}</dd>
              <dt>Téléphone</dt>
              <dd>
                <a href={`tel:${EDITEUR.telephone.replace(/\s/g, "")}`}>{EDITEUR.telephone}</a>
              </dd>
              <dt>Courriel</dt>
              <dd>{mail}</dd>
            </dl>
          ),
        },
        {
          id: "publication",
          title: "Responsable de la publication",
          body: (
            <p>
              {EDITEUR.directeur}, joignable à l’adresse {mail}.
            </p>
          ),
        },
        {
          id: "hebergement",
          title: "Hébergement",
          body: (
            <>
              <p>
                <strong>Le site</strong> est hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723,
                États-Unis — vercel.com.
              </p>
              <p>
                <strong>Les données des comptes</strong> (profils, progression, messages, fichiers) sont hébergées par
                Supabase Inc., 970 Toa Payoh North #07-04, Singapour 318992 — supabase.com, sur des serveurs situés à
                Paris (Union européenne).
              </p>
              <p>
                <strong>Les paiements</strong> sont traités par Stripe Payments Europe, Ltd., 1 Grand Canal Street
                Lower, Grand Canal Dock, Dublin, D02 H210, Irlande — stripe.com.
              </p>
            </>
          ),
        },
        {
          id: "propriete",
          title: "Propriété intellectuelle",
          body: (
            <>
              <p>
                Les formations, leçons, vidéos, prompts, exercices, documents, textes, visuels et le code de la
                plateforme sont la propriété de {EDITEUR.nom}, sauf mention contraire. Toute reproduction, diffusion ou
                adaptation, totale ou partielle, sans autorisation écrite préalable est interdite.
              </p>
              <p>
                Les messages, images et fichiers publiés par les membres dans la Communauté restent la propriété de
                leurs auteurs. Les conditions d’utilisation des formations achetées sont précisées dans les{" "}
                <Link href="/cgv">conditions générales de vente</Link>.
              </p>
            </>
          ),
        },
        {
          id: "donnees",
          title: "Données personnelles",
          body: (
            <p>
              La façon dont vos données sont collectées, utilisées et protégées, ainsi que vos droits, sont détaillés
              dans la <Link href="/confidentialite">politique de confidentialité</Link>.
            </p>
          ),
        },
        {
          id: "signalement",
          title: "Signaler un contenu",
          body: (
            <p>
              Pour signaler un message ou un fichier que vous estimez illicite, écrivez à {mail} en précisant
              l’adresse de la page concernée et le motif du signalement. L’équipe le retire sans délai s’il est
              manifestement illicite.
            </p>
          ),
        },
        {
          id: "droit",
          title: "Droit applicable",
          body: (
            <p>
              Les présentes mentions sont soumises au droit français. En cas de litige, et à défaut de résolution
              amiable, les tribunaux français sont seuls compétents.
            </p>
          ),
        },
      ]}
    />
  );
}
