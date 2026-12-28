import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/components/legal/LegalDoc";
import { EDITEUR } from "@/lib/legal";

export const metadata: Metadata = { title: "Politique de confidentialité" };

const mail = <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>;

export default function ConfidentialitePage() {
  return (
    <LegalDoc
      title="Politique de confidentialité"
      updated="16 décembre 2026"
      intro={
        <p className="!mt-0">
          Cette page explique quelles données l’Espace MJ FORM collecte, pourquoi, combien de temps elles sont
          gardées, qui peut les voir et comment exercer vos droits. Nous collectons le strict nécessaire, nous ne
          vendons aucune donnée et la plateforme n’utilise ni publicité ni outil de mesure d’audience.
        </p>
      }
      sections={[
        {
          id: "responsable",
          title: "Responsable du traitement",
          body: (
            <p>
              {EDITEUR.nom} (marque {EDITEUR.marque}), {EDITEUR.siege}, SIRET {EDITEUR.siret}. Pour toute question
              sur vos données : {mail}.
            </p>
          ),
        },
        {
          id: "donnees",
          title: "Les données collectées",
          body: (
            <ul>
              <li>
                <strong>Votre compte</strong> : prénom, nom, adresse email, entreprise ou commerce (facultatif), mot
                de passe (enregistré chiffré : personne, pas même l’équipe, ne peut le lire), code de
                parrainage et, si un membre vous a invité, lien avec lui. Votre parrain voit seulement combien de
                personnes il a invitées et combien ont acheté, jamais leur nom.
              </li>
              <li>
                <strong>Votre profil</strong>, si vous le complétez : photo, présentation, métier.
              </li>
              <li>
                <strong>Votre apprentissage</strong> : leçons terminées, position dans les vidéos, notes personnelles,
                réponses aux quiz et aux exercices, questions posées à l’équipe.
              </li>
              <li>
                <strong>La Communauté</strong> : messages, commentaires, images, documents PDF et réactions que vous
                publiez.
              </li>
              <li>
                <strong>Vos achats</strong> : formation achetée, montant, date, identifiants du paiement chez Stripe,
                et votre accord pour l’accès immédiat. Vos numéros de carte ne passent jamais par nos serveurs.
              </li>
              <li>
                <strong>Données techniques</strong> : journaux de connexion conservés par nos hébergeurs pour la
                sécurité (adresse IP, date, page demandée).
              </li>
            </ul>
          ),
        },
        {
          id: "finalites",
          title: "Pourquoi et sur quelle base",
          body: (
            <ul>
              <li>
                <strong>Fournir l’espace et les formations</strong> (compte, accès, progression, Communauté) :
                exécution du contrat qui nous lie lorsque vous vous inscrivez ou achetez une formation.
              </li>
              <li>
                <strong>Encaisser les paiements et tenir la comptabilité</strong> : exécution du contrat et obligation
                légale.
              </li>
              <li>
                <strong>Sécuriser les comptes</strong> (vérification que votre mot de passe ne figure pas dans une fuite
                connue, lutte contre les abus) : notre intérêt légitime à protéger la plateforme et ses membres.
              </li>
              <li>
                <strong>Vous écrire au sujet de votre compte</strong> (lien de connexion, mot de passe oublié,
                information importante sur une formation) : exécution du contrat. Nous n’envoyons aucune lettre
                commerciale sans votre accord.
              </li>
            </ul>
          ),
        },
        {
          id: "visibilite",
          title: "Ce que les autres membres voient",
          body: (
            <>
              <p>
                Les autres membres voient votre prénom, l’initiale de votre nom, votre photo, votre présentation et ce
                que vous publiez dans la Communauté. À votre inscription, un message d’accueil est publié avec votre
                prénom et l’initiale de votre nom ; vous pouvez le retirer.
              </p>
              <p>
                Votre adresse email, votre progression, vos notes et vos réponses aux exercices ne sont visibles que par
                vous. L’équipe MJ FORM peut consulter les réponses aux exercices et les questions pour vous accompagner.
              </p>
            </>
          ),
        },
        {
          id: "destinataires",
          title: "Nos prestataires",
          body: (
            <>
              <p>Vos données ne sont transmises qu’aux prestataires nécessaires au fonctionnement de la plateforme :</p>
              <ul>
                <li>
                  <strong>Supabase</strong> — base de données, comptes et fichiers, hébergés à Paris (Union
                  européenne).
                </li>
                <li>
                  <strong>Vercel</strong> — hébergement du site. Les pages transitent par son réseau mondial ; les
                  transferts hors de l’Union européenne sont encadrés par les clauses contractuelles types de la
                  Commission européenne et le Data Privacy Framework.
                </li>
                <li>
                  <strong>Stripe</strong> — paiement par carte, en tant que responsable de traitement pour ses propres
                  obligations (lutte contre la fraude, réglementation bancaire).
                </li>
                <li>
                  <strong>Le service d’envoi d’emails</strong> utilisé pour les liens de connexion et de mot de passe
                  oublié, qui ne reçoit que votre adresse email et le contenu du message.
                </li>
                <li>
                  <strong>Have I Been Pwned</strong> — lorsque vous choisissez un mot de passe, seuls les 5 premiers
                  caractères de son empreinte chiffrée sont envoyés à ce service, jamais le mot de passe ni votre
                  email : il ne peut pas savoir lequel vous avez choisi.
                </li>
                <li>
                  <strong>YouTube</strong> — une vidéo YouTube partagée dans la Communauté ne se charge que si vous
                  cliquez dessus, en mode de confidentialité renforcée (youtube-nocookie.com).
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "duree",
          title: "Combien de temps",
          body: (
            <ul>
              <li>
                <strong>Compte, profil, apprentissage et Communauté</strong> : tant que votre compte existe. Il est
                supprimé sur simple demande ; un compte resté sans connexion pendant 3 ans est supprimé après un email
                de prévenance.
              </li>
              <li>
                <strong>Achats et pièces comptables</strong> : 10 ans, comme l’impose le Code de commerce, même après
                la suppression du compte.
              </li>
              <li>
                <strong>Journaux techniques</strong> : 12 mois au plus.
              </li>
            </ul>
          ),
        },
        {
          id: "cookies",
          title: "Cookies",
          body: (
            <p>
              L’espace n’utilise que des cookies indispensables à son fonctionnement : votre session de connexion, la
              page à retrouver après la connexion et le code de parrainage d’un lien d’invitation. Aucun cookie
              publicitaire ou de mesure d’audience n’est déposé ; ces cookies ne demandent donc pas votre
              consentement.
            </p>
          ),
        },
        {
          id: "droits",
          title: "Vos droits",
          body: (
            <>
              <p>
                Vous pouvez accéder à vos données, les corriger, les faire supprimer, en limiter l’usage, vous opposer à
                un traitement fondé sur notre intérêt légitime et les récupérer dans un format lisible (portabilité).
                Une grande partie se fait directement depuis votre <Link href="/profil">profil</Link>. Pour le reste,
                ou pour supprimer votre compte, écrivez à {mail} : nous répondons sous un mois.
              </p>
              <p>
                Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL
                (cnil.fr).
              </p>
            </>
          ),
        },
        {
          id: "securite",
          title: "Sécurité",
          body: (
            <p>
              Les échanges sont chiffrés (HTTPS). Chaque membre n’accède qu’à ses propres données grâce à des règles
              appliquées directement par la base de données. Les vidéos et documents des formations ne sont servis que
              par des liens temporaires, réservés aux membres qui y ont accès.
            </p>
          ),
        },
      ]}
    />
  );
}
