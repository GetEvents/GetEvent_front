import {
  PLATFORM_FEE_PERCENT,
  WITHDRAWAL_WORKING_DAYS,
  ticketPrice,
} from "@/lib/fees";
import { MIN_AGE } from "@/lib/legal";
import type { Metadata } from "next";
import Link from "next/link";
import { shareMetadata } from "@/lib/seo";
import { LegalPage, legalStyles as styles } from "../LegalPage";

export const metadata: Metadata = {
  title: "Conditions générales d’utilisation",
  alternates: { canonical: "/legal/terms-of-use" },
  description: "Règles d’utilisation de la plateforme GetEvent.",
  ...shareMetadata({
    title: "Conditions générales d’utilisation | GetEvent",
    description: "Règles d’utilisation de la plateforme GetEvent.",
    path: "/legal/terms-of-use",
  }),
};

export default function TermsOfUsePage() {
  return (
    <LegalPage
      title="Conditions d’utilisation"
      lead="Les règles qui encadrent la création d’un compte, l’organisation d’événements, les inscriptions, la messagerie et les paiements sur GetEvent."
    >
      <section className={styles.section}>
        <h2>1. Objet et acceptation</h2>
        <p>
          GetEvent permet de créer, publier et gérer des événements, de s’y
          inscrire, d’échanger avec les participants, d’émettre des billets et,
          selon les cas, de traiter des paiements. L’utilisation d’un compte ou
          l’achat d’un billet sans compte vaut acceptation des présentes
          conditions. La politique de confidentialité en fait partie intégrante.
        </p>
      </section>

      <section className={styles.section}>
        <h2>2. Accès et compte</h2>
        <p>
          L’utilisateur fournit des informations exactes et les maintient à
          jour. Il protège ses identifiants, ne partage pas son compte et
          avertit GetEvent de tout accès suspect. L’inscription est réservée aux
          personnes âgées d’au moins {MIN_AGE} ans. Un mineur doit agir avec
          l’autorisation de son représentant légal, et un compte organisateur
          est réservé aux personnes majeures.
        </p>
        <p>
          <strong>Un billet peut être réservé sans compte</strong>, avec un
          prénom, un nom et une adresse e-mail. Les mêmes règles d’âge
          s’appliquent. Les billets et un lien personnel vers la commande sont
          envoyés à cette adresse : l’acheteur vérifie qu’elle est exacte et ne
          partage pas ce lien, car il permet de voir et d’annuler les billets.
          S’il crée ensuite un compte avec la même adresse, ses billets y sont
          rattachés.
        </p>
        <p>
          GetEvent peut demander une vérification raisonnable et suspendre un
          compte en cas d’informations manifestement fausses, d’usage frauduleux
          ou de risque pour la sécurité.
        </p>
      </section>

      <section className={styles.section}>
        <h2>3. Obligations des organisateurs</h2>
        <p>L’organisateur est seul responsable :</p>
        <ul>
          <li>
            de la réalité, de la légalité et du bon déroulement de son événement
            ;
          </li>
          <li>
            de l’exactitude du prix, des dates, du lieu, de la capacité, des
            conditions d’accès et de remboursement annoncées ;
          </li>
          <li>
            des autorisations administratives, assurances, licences et droits de
            propriété intellectuelle nécessaires ;
          </li>
          <li>
            de l’information des participants en cas de modification, report ou
            annulation ;
          </li>
          <li>
            de l’usage licite et confidentiel des informations auxquelles il
            accède sur ses participants.
          </li>
        </ul>
        <p>
          GetEvent fournit un outil technique et n’est ni l’organisateur ni le
          vendeur de l’événement, sauf indication expresse contraire.
        </p>
      </section>

      <section className={styles.section}>
        <h2>4. Inscriptions, billets et contrôle d’accès</h2>
        <p>
          Une inscription n’est confirmée qu’après validation affichée par la
          plateforme et, pour un événement payant, confirmation du paiement. Le
          billet et son QR code sont personnels. Leur copie, revente non
          autorisée ou utilisation frauduleuse peut entraîner leur annulation.
        </p>
        <p>
          Les conditions particulières annoncées par l’organisateur complètent
          les présentes conditions, à condition de ne pas leur être contraires.
        </p>
        <p>
          En cas de report, l’organisateur informe les participants de la
          nouvelle date et les billets restent valables. Le participant qui ne
          peut pas venir à la nouvelle date écrit à{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a> avant
          celle-ci pour demander son remboursement.
        </p>
      </section>

      <section className={styles.section}>
        <h2>5. Paiements et remboursements</h2>
        <p>
          Les paiements sont exécutés par FedaPay. Ses propres conditions
          peuvent s’appliquer. GetEvent ne conserve pas les données complètes de
          carte bancaire. Les prix et devises sont affichés avant la
          confirmation de l’opération.
        </p>
        <p>
          Sous réserve des droits prévus ci-dessous et par la loi, les règles
          d’annulation et de remboursement sont fixées et mises en œuvre par
          l’organisateur. En cas de contestation, l’utilisateur doit d’abord le
          contacter ; GetEvent peut fournir les éléments techniques dont il
          dispose sans garantir l’issue du remboursement.
        </p>
        <p>
          GetEvent perçoit une commission sur chaque billet payant :{" "}
          {PLATFORM_FEE_PERCENT} % du prix fixé par l’organisateur. Lors de la
          publication, l’organisateur choisit qui la paie. S’il la prend en
          charge, elle est retenue sur ses ventes. S’il la fait payer aux
          participants, elle est ajoutée à son prix : le prix affiché la
          comprend.
        </p>
        <p>
          Lorsque l’organisateur annule son événement ou l’inscription d’un
          participant, celui-ci est remboursé du prix total du billet : la part
          de l’organisateur est reprise sur son solde et GetEvent restitue sa
          commission. Lorsque la réservation échoue faute de place, GetEvent
          rembourse le prix total du billet.
        </p>
        <p>
          <strong>
            Le participant qui annule lui-même son billet dans les{" "}
            {WITHDRAWAL_WORKING_DAYS} jours ouvrables suivant l’achat est
            remboursé du prix total, sans avoir à donner de motif.
          </strong>{" "}
          Le jour de l’achat, les samedis et les dimanches ne comptent pas. Les
          conditions de l’organisateur ne peuvent pas supprimer ce droit.
        </p>
        <p>
          <strong>
            Après ce délai, la commission n’est pas remboursée, quelle que soit
            la personne qui la paie.
          </strong>{" "}
          Si le remboursement est accepté, le participant reçoit le prix payé
          moins la commission. Par exemple, pour un billet à 10 000 FCFA, il
          reçoit {ticketPrice(10000, false).organizer.toLocaleString("fr-FR")}{" "}
          FCFA si la commission est à la charge de l’organisateur. Si elle
          s’ajoute au prix, il paie{" "}
          {ticketPrice(10000, true).shown.toLocaleString("fr-FR")} FCFA et
          reçoit {ticketPrice(10000, true).organizer.toLocaleString("fr-FR")}{" "}
          FCFA.
        </p>
        <p>
          Le participant peut annuler son billet depuis son compte, ou depuis le
          lien reçu par e-mail s’il a acheté sans compte, tant que l’événement
          n’a pas commencé et que le billet n’a pas été utilisé. Les
          remboursements sont effectués par le moyen de paiement utilisé à
          l’achat, au plus tard 30 jours ouvrables après l’annulation.
        </p>
        <p>
          <strong>
            L’organisateur peut retirer les recettes d’un événement 24 heures
            après la fin de celui-ci.
          </strong>{" "}
          Si aucune date de fin n’est indiquée, le délai court à partir du début
          de l’événement. Jusque-là, les ventes apparaissent sur son solde mais
          restent bloquées, afin de pouvoir rembourser les participants en cas
          d’annulation. Le retrait se fait à sa demande, depuis son tableau de
          bord, vers le numéro Mobile Money de son profil, commission déduite
          lorsqu’elle est à sa charge.
        </p>
      </section>

      <section className={styles.section}>
        <h2>6. Contenus et comportements interdits</h2>
        <p>Il est interdit d’utiliser GetEvent pour :</p>
        <ul>
          <li>
            publier un événement, message ou contenu illégal, trompeur, haineux,
            violent ou portant atteinte aux droits d’autrui ;
          </li>
          <li>
            harceler un utilisateur, usurper une identité ou collecter des
            données sans droit ;
          </li>
          <li>
            contourner la sécurité, perturber le service, introduire un
            programme malveillant ou automatiser des accès abusifs ;
          </li>
          <li>
            organiser une fraude, un paiement illicite ou une activité interdite
            par la réglementation béninoise.
          </li>
        </ul>
        <p>
          L’utilisateur accorde à GetEvent une autorisation non exclusive,
          limitée au fonctionnement et à la promotion de l’événement concerné,
          pour héberger et afficher les contenus qu’il publie. Il en conserve la
          propriété.
        </p>
      </section>

      <section className={styles.section}>
        <h2>7. Modération, suspension et suppression</h2>
        <p>
          GetEvent peut retirer un contenu, limiter une fonctionnalité,
          invalider un billet ou suspendre un compte lorsque cela est
          raisonnablement nécessaire pour faire respecter les présentes
          conditions, protéger les utilisateurs, répondre à une autorité
          compétente ou sécuriser la plateforme. Sauf urgence ou interdiction
          légale, l’utilisateur est informé du motif et peut présenter ses
          observations.
        </p>
        <p>
          L’utilisateur peut supprimer son compte depuis le service. Son profil
          est alors effacé ; les documents liés aux paiements sont conservés dix
          ans, comme l’exigent les règles comptables. Un organisateur doit
          d’abord terminer ou annuler ses événements vendus et régler les
          remboursements en attente.
        </p>
      </section>

      <section className={styles.section}>
        <h2>8. Disponibilité et responsabilité</h2>
        <p>
          GetEvent s’efforce d’assurer un service disponible et sécurisé, sans
          garantir une absence totale d’interruption ou d’erreur. Une
          maintenance, une panne de réseau, un prestataire tiers ou un événement
          de force majeure peut affecter temporairement la plateforme.
        </p>
        <p>
          GetEvent répond de ses propres manquements dans les limites autorisées
          par la loi. Il ne répond pas de l’exécution de l’événement par
          l’organisateur, des contenus publiés par les utilisateurs ni d’un
          dommage causé exclusivement par un tiers ou par l’usage fautif de
          l’utilisateur. Aucune clause ne limite un droit auquel la loi interdit
          de renoncer.
        </p>
      </section>

      <section className={styles.section}>
        <h2>9. Modification des conditions</h2>
        <p>
          GetEvent peut adapter ces conditions à l’évolution du service ou de la
          réglementation. Une modification importante est portée à la
          connaissance des utilisateurs dans un délai raisonnable. La version et
          sa date sont accessibles sur cette page.
        </p>
      </section>

      <section className={styles.section}>
        <h2>10. Réclamations, droit applicable et différends</h2>
        <p>
          Une réclamation peut être envoyée à{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>, avec
          le numéro de commande, ou au téléphone et à l’adresse postale indiqués
          dans les <Link href="/legal/legal-notice">mentions légales</Link>.
          GetEvent répond dans les 30 jours.
        </p>
        <p>
          Les présentes conditions sont régies par le droit béninois. Avant
          toute action, les parties s’efforcent de résoudre leur différend à
          l’amiable en écrivant à{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>. À
          défaut d’accord, les juridictions matériellement et territorialement
          compétentes sont saisies conformément aux règles applicables.
        </p>
      </section>
    </LegalPage>
  );
}
