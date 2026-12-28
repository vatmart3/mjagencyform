import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/components/legal/LegalDoc";
import { EDITEUR, MEDIATEUR } from "@/lib/legal";

export const metadata: Metadata = { title: "Conditions générales de vente" };

const mail = <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>;

export default function CgvPage() {
  return (
    <LegalDoc
      title="Conditions générales de vente"
      updated="28 décembre 2026"
      intro={
        <p className="!mt-0">
          Les présentes conditions s’appliquent à tout achat sur l’Espace MJ FORM : formation en ligne, pack de formations ou place à un atelier à Sète. Elles sont
          acceptées en cochant la case prévue avant le paiement. La version applicable est celle en ligne au jour de
          la commande.
        </p>
      }
      sections={[
        {
          id: "vendeur",
          title: "Le vendeur",
          body: (
            <p>
              Les formations sont vendues par {EDITEUR.nom} ({EDITEUR.forme.toLowerCase()}), marque {EDITEUR.marque},
              SIRET {EDITEUR.siret}, dont le siège est situé {EDITEUR.siege}. Contact : {mail} ou{" "}
              {EDITEUR.telephone}. Toutes les informations sur l’éditeur figurent dans les{" "}
              <Link href="/mentions-legales">mentions légales</Link>.
            </p>
          ),
        },
        {
          id: "objet",
          title: "Ce qui est vendu",
          body: (
            <>
              <p>
                Chaque formation en ligne donne accès, dans l’Espace MJ FORM, à un ensemble de leçons : vidéos, textes,
                prompts à copier, exercices, quiz et documents à télécharger. Le programme, la durée indicative, le
                niveau et le prix de chaque formation sont présentés sur sa page avant l’achat.
              </p>
              <p>
                Certaines formations proposent une leçon gratuite, ouverte après la création d’un compte gratuit, pour
                découvrir la formation avant de l’acheter. Sa présence est indiquée sur la page de la formation.
              </p>
              <p>
                Un pack réunit plusieurs formations en ligne pour un prix unique (par exemple le Pack Démarrage :
                formations 1 et 3). Son contenu et son prix sont indiqués sur sa page. L’achat d’un pack ouvre l’accès
                à chacune de ses formations, dans les conditions décrites ci-dessous.
              </p>
              <p>
                MJ FORM organise aussi des ateliers en présentiel à Sète, à date fixe et en petit groupe. Leur
                réservation suit les mêmes conditions, complétées par l’article « Ateliers à Sète ».
              </p>
            </>
          ),
        },
        {
          id: "compte",
          title: "Compte personnel",
          body: (
            <p>
              L’achat nécessite un compte, créé gratuitement. Vous vous engagez à fournir des informations exactes et à
              garder votre mot de passe confidentiel. Le compte et l’accès aux formations sont personnels : ils ne
              peuvent être ni partagés, ni prêtés, ni revendus.
            </p>
          ),
        },
        {
          id: "prix",
          title: "Prix",
          body: (
            <p>
              Les prix sont indiqués en euros, toutes taxes comprises ({EDITEUR.tva}). Le prix facturé est celui
              affiché au moment de la commande. {EDITEUR.nom} peut modifier ses prix à tout moment ; un changement ne
              s’applique jamais à une commande déjà payée.
            </p>
          ),
        },
        {
          id: "parrainage",
          title: "Parrainage",
          body: (
            <>
              <p>
                Chaque membre dispose d’un lien et d’un code de parrainage. Une personne qui crée son compte avec ce lien,
                ou saisit ce code dans son profil dans les 30 jours, devient son filleul. Son premier achat, à partir de
                30 €, est réduit de 10 €.
              </p>
              <p>
                Le parrain reçoit 10 € dans sa cagnotte 14 jours après cet achat, s’il n’a pas été remboursé. Un même
                filleul ne compte qu’une fois. La cagnotte est déduite automatiquement du prochain achat du parrain, à
                partir de 30 €, en laissant au moins 1 € à payer. Elle n’est ni convertible en argent, ni cessible, et
                n’a pas de date limite.
              </p>
              <p>
                En cas de remboursement d’un achat, la somme rendue est celle réellement payée, et la cagnotte utilisée
                est recréditée. Se parrainer soi-même avec un second compte annule les avantages obtenus. {EDITEUR.nom}{" "}
                peut modifier ou arrêter le parrainage : les sommes déjà acquises restent utilisables.
              </p>
            </>
          ),
        },
        {
          id: "commande",
          title: "Commande et paiement",
          body: (
            <>
              <p>Pour commander, vous :</p>
              <ul>
                <li>choisissez la formation, le pack ou la date d’atelier, et cliquez sur le bouton d’achat ;</li>
                <li>
                  cochez la case par laquelle vous acceptez les présentes conditions et, pour une formation ou un pack
                  en ligne, demandez l’accès immédiat (voir l’article « Droit de rétractation ») ;
                </li>
                <li>payez par carte bancaire sur la page sécurisée de notre prestataire Stripe.</li>
              </ul>
              <p>
                La commande est ferme une fois le paiement accepté. Vos coordonnées bancaires sont saisies et traitées
                uniquement par Stripe : {EDITEUR.nom} n’y a jamais accès. Un reçu vous est adressé par email.
              </p>
            </>
          ),
        },
        {
          id: "acces",
          title: "Accès à la formation",
          body: (
            <>
              <p>
                L’accès s’ouvre automatiquement dans votre espace dès la confirmation du paiement, en général en
                quelques secondes. S’il n’apparaît pas, écrivez-nous à {mail} : nous l’ouvrons manuellement.
              </p>
              <p>
                L’accès est accordé sans limite de durée, tant que la plateforme est exploitée. En cas d’arrêt de la
                plateforme, vous en serez prévenu par email au moins trois mois à l’avance, pour vous laisser le temps
                de terminer la formation et de télécharger vos documents.
              </p>
              <p>
                Le contenu d’une formation peut être mis à jour (nouvelles leçons, outils qui évoluent) ; ces mises à
                jour sont incluses, sans supplément.
              </p>
            </>
          ),
        },
        {
          id: "retractation",
          title: "Droit de rétractation",
          body: (
            <>
              <p>
                En principe, un consommateur dispose de 14 jours pour se rétracter d’un achat à distance. Ce droit ne
                s’applique pas à la fourniture d’un contenu numérique sans support matériel dont l’exécution a commencé
                avec l’accord préalable et exprès du consommateur, qui a reconnu perdre ainsi son droit de rétractation
                (article L221-28, 13°, du Code de la consommation).
              </p>
              <p>
                C’est le cas de nos formations en ligne : avant de payer, vous cochez une case par laquelle vous
                demandez l’accès immédiat à la formation et reconnaissez renoncer à votre droit de rétractation. Sans
                cette case cochée, la commande n’est pas possible. Cet accord est enregistré, avec sa date, dans
                le dossier de votre paiement.
              </p>
              <p>
                Les mêmes règles s’appliquent aux professionnels employant cinq salariés au plus qui achètent une
                formation n’entrant pas dans le champ de leur activité principale (article L221-3 du Code de la
                consommation).
              </p>
            </>
          ),
        },
        {
          id: "garantie-14-jours",
          title: "Satisfait ou remboursé pendant 14 jours",
          body: (
            <>
              <p>
                Pour une formation ou un pack acheté en ligne : si vous n’êtes pas convaincu, écrivez-nous à {mail} dans
                les 14 jours qui suivent l’achat. Nous vous remboursons la totalité du prix payé, sans avoir à vous
                justifier, sur le moyen de paiement utilisé, dans les 14 jours suivant votre demande.
              </p>
              <p>
                Le remboursement ferme l’accès à la formation achetée (pour un pack : à toutes ses formations). Cette
                garantie commerciale s’ajoute à vos droits légaux ; elle ne remet pas en cause la renonciation au droit
                de rétractation décrite ci-dessus.
              </p>
            </>
          ),
        },
        {
          id: "ateliers",
          title: "Ateliers à Sète",
          body: (
            <>
              <p>
                La page de chaque formation indique les prochaines dates, le lieu, la durée, le prix et le nombre de
                places réellement restantes. Pendant le paiement, votre place est gardée 30 minutes ; si le paiement
                n’aboutit pas dans ce délai, elle est libérée. La réservation est confirmée dès le paiement accepté.
              </p>
              <p>
                Vous pouvez annuler votre réservation en écrivant à {mail} dans les 14 jours qui suivent le paiement,
                tant que l’atelier n’a pas commencé : vous êtes alors remboursé intégralement.
              </p>
              <p>
                Si MJ FORM doit annuler un atelier (nombre de participants insuffisant, empêchement des formateurs),
                vous êtes prévenu par email et remboursé intégralement, ou, si vous le préférez, inscrit à une autre
                date.
              </p>
            </>
          ),
        },
        {
          id: "conformite",
          title: "Garantie et problème technique",
          body: (
            <p>
              Vous bénéficiez de la garantie légale de conformité des contenus numériques (articles L224-25-1 et
              suivants du Code de la consommation). Si une leçon ne s’affiche pas, si une vidéo ne se lit pas ou si un
              document est illisible, signalez-le à {mail} : nous le corrigeons dans un délai raisonnable et, si ce
              n’est pas possible, nous vous remboursons tout ou partie du prix.
            </p>
          ),
        },
        {
          id: "usage",
          title: "Utilisation des contenus",
          body: (
            <>
              <p>
                Les contenus des formations sont protégés par le droit d’auteur. Vous pouvez les consulter, télécharger
                les documents fournis et réutiliser les prompts et modèles pour votre propre activité. Il est interdit de
                les reproduire, de les diffuser, de les revendre ou de les mettre à disposition de tiers, gratuitement
                ou non.
              </p>
              <p>
                En cas d’usage contraire à ces règles (partage de compte, diffusion des vidéos…), {EDITEUR.nom} peut
                suspendre l’accès après vous en avoir averti par email.
              </p>
            </>
          ),
        },
        {
          id: "responsabilite",
          title: "Responsabilité",
          body: (
            <p>
              Les formations ont une vocation pédagogique. Les outils d’intelligence artificielle peuvent produire des
              réponses inexactes : vous restez responsable de l’usage que vous faites de leurs résultats dans votre
              activité, notamment de la vérification des informations et du respect des règles sur les données
              personnelles. {EDITEUR.nom} ne saurait être tenu responsable d’une interruption momentanée de la
              plateforme pour maintenance ou d’une indisponibilité d’un outil tiers présenté dans une formation.
            </p>
          ),
        },
        {
          id: "donnees",
          title: "Données personnelles",
          body: (
            <p>
              Les données nécessaires à la commande sont traitées conformément à la{" "}
              <Link href="/confidentialite">politique de confidentialité</Link>.
            </p>
          ),
        },
        {
          id: "litiges",
          title: "Réclamations et litiges",
          body: (
            <>
              <p>
                Pour toute réclamation, écrivez d’abord à {mail} : nous vous répondons sous 7 jours ouvrés et
                cherchons une solution amiable.
              </p>
              {MEDIATEUR && (
                <p>
                  À défaut d’accord, et après une réclamation écrite restée sans réponse satisfaisante, vous pouvez
                  saisir gratuitement le médiateur de la consommation : {MEDIATEUR.nom}, {MEDIATEUR.adresse} —{" "}
                  <a href={MEDIATEUR.site}>{MEDIATEUR.site.replace(/^https?:\/\//, "")}</a>.
                </p>
              )}
              <p>
                Les présentes conditions sont soumises au droit français. En cas de litige, le consommateur peut saisir
                le tribunal du lieu où il demeurait au moment de la commande ou celui du lieu de survenance du fait
                dommageable.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
