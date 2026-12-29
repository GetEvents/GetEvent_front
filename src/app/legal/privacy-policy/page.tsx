import type { Metadata } from "next";
import CookieSettingsButton from "@/components/CookieConsent/CookieSettingsButton";
import { shareMetadata } from "@/lib/seo";
import { LegalPage, legalStyles as styles } from "../LegalPage";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  alternates: { canonical: "/legal/privacy-policy" },
  description: "Comment GetEvent collecte, utilise et protège vos données.",
  ...shareMetadata({
    title: "Politique de confidentialité | GetEvent",
    description: "Comment GetEvent collecte, utilise et protège vos données.",
    path: "/legal/privacy-policy",
  }),
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      lead="Cette politique explique, en langage clair, quelles données GetEvent utilise, pourquoi elles sont nécessaires et comment exercer vos droits."
    >
      <section className={styles.section}>
        <h2>1. Responsable du traitement</h2>
        <p>
          Le responsable des traitements réalisés pour exploiter GetEvent est
          Migbedon Marcelin Tingougoui, entrepreneur individuel exerçant sous le
          nom commercial GET EVENTS (RCCM Aplahoué n° RB/APL/26 A 5745), dont
          l’adresse figure dans les mentions légales. Les demandes relatives aux
          données personnelles peuvent être adressées à{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>.
        </p>
      </section>

      <section className={styles.section}>
        <h2>2. Données traitées et finalités</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Données</th>
                <th>Pourquoi</th>
                <th>Fondement</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  Nom, prénom, e-mail, photo, date de naissance, pays, ville,
                  téléphone et rôle
                </td>
                <td>
                  Créer et gérer le compte, vérifier l’identité fonctionnelle et
                  contacter l’utilisateur
                </td>
                <td>Exécution du service demandé</td>
              </tr>
              <tr>
                <td>Identifiants Google, si cette connexion est choisie</td>
                <td>
                  Authentifier l’utilisateur sans créer un autre mot de passe
                </td>
                <td>Choix de l’utilisateur et exécution du service</td>
              </tr>
              <tr>
                <td>
                  Événements, inscriptions, messages, notifications et billets
                  avec QR code
                </td>
                <td>
                  Organiser les événements, permettre les échanges et contrôler
                  l’accès
                </td>
                <td>Exécution du service</td>
              </tr>
              <tr>
                <td>
                  Montant, devise, statut, prestataire et références de
                  transaction
                </td>
                <td>
                  Traiter le paiement, reverser les organisateurs, prévenir la
                  fraude et tenir les justificatifs
                </td>
                <td>Exécution du service et obligations légales</td>
              </tr>
              <tr>
                <td>
                  Adresse IP, pays estimé, journaux techniques et données de
                  session
                </td>
                <td>
                  Sécuriser la plateforme, diagnostiquer les incidents et
                  adapter certains services
                </td>
                <td>Sécurité et intérêt légitime de GetEvent</td>
              </tr>
              <tr>
                <td>
                  Nom, e-mail et téléphone de l’acheteur, noms des participants
                  pour les billets nominatifs, date et version des conditions
                  acceptées
                </td>
                <td>
                  Établir la commande et les billets, prouver l’accord donné
                </td>
                <td>Exécution du service et obligations légales</td>
              </tr>
              <tr>
                <td>
                  Numéro Mobile Money, solde et historique des retraits de
                  l’organisateur
                </td>
                <td>Verser les recettes</td>
                <td>Exécution du service et obligations légales</td>
              </tr>
              <tr>
                <td>
                  Avis publiés (avec prénom, initiale du nom et photo) et
                  événements favoris
                </td>
                <td>Informer les autres utilisateurs, retrouver ses favoris</td>
                <td>Exécution du service demandé</td>
              </tr>
              <tr>
                <td>Abonnement aux notifications du navigateur</td>
                <td>Envoyer les notifications activées par l’utilisateur</td>
                <td>Consentement</td>
              </tr>
              <tr>
                <td>Numéro WhatsApp, si vous réservez par WhatsApp</td>
                <td>Traiter la réservation et envoyer les billets</td>
                <td>Exécution du service demandé</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          La date de naissance sert uniquement à vérifier l’âge minimum : 16 ans
          pour un compte, 18 ans pour un organisateur. Si vous achetez un billet
          pour une autre personne, informez-la que son nom nous est transmis.
        </p>
        <p>
          GetEvent ne reçoit pas le numéro complet de votre carte bancaire : il
          est traité directement par le prestataire de paiement choisi.
        </p>
      </section>

      <section className={styles.section}>
        <h2>3. Caractère obligatoire</h2>
        <p>
          Les champs signalés comme obligatoires sont nécessaires à la création
          du compte ou à l’utilisation de la fonctionnalité demandée. Sans eux,
          GetEvent peut ne pas être en mesure de fournir le service. Le pays et
          le téléphone sont notamment requis pour certains comptes organisateurs
          et services de paiement.
        </p>
      </section>

      <section className={styles.section}>
        <h2>4. Destinataires et prestataires</h2>
        <p>
          Dans la limite nécessaire à leurs missions, les données peuvent être
          accessibles :
        </p>
        <ul>
          <li>à l’équipe habilitée de GetEvent ;</li>
          <li>
            aux organisateurs pour gérer leurs événements et participants ;
          </li>
          <li>
            à <strong>FedaPay</strong> : paiements, remboursements et retraits
            (nom, e-mail, téléphone, pays) ;
          </li>
          <li>
            à <strong>Stripe</strong> : création d’un identifiant client à
            l’inscription (e-mail) ;
          </li>
          <li>
            à <strong>Supabase</strong> : hébergement de la base de données ;
          </li>
          <li>
            à <strong>Render et Netlify</strong> : hébergement de l’API et du
            site ;
          </li>
          <li>
            à <strong>Cloudinary</strong> : hébergement des photos et images ;
          </li>
          <li>
            à <strong>Brevo</strong> : envoi des e-mails (adresse et contenu du
            message) ;
          </li>
          <li>
            à <strong>Google</strong> : connexion avec Google si vous la
            choisissez, et Google Maps si vous l’acceptez ;
          </li>
          <li>
            à <strong>Meta (WhatsApp)</strong> : échanges et envoi des billets
            si vous réservez par WhatsApp ;
          </li>
          <li>
            à <strong>ipapi.co</strong> : estimation du pays à l’inscription
            (adresse IP) ;
          </li>
          <li>
            à <strong>Sentry</strong> : détection des erreurs techniques ;
          </li>
          <li>
            à <strong>Umami</strong> : mesure d’audience anonyme ;
          </li>
          <li>
            à{" "}
            <strong>
              l’éditeur de votre navigateur (Google, Apple, Mozilla ou
              Microsoft)
            </strong>{" "}
            : acheminement des notifications si vous les activez ;
          </li>
          <li>aux autorités habilitées lorsqu’une règle de droit l’impose.</li>
        </ul>
        <p>
          Dans la discussion d’un événement, les autres membres voient votre
          nom, votre prénom et votre photo, mais pas votre adresse e-mail.
          L’organisateur voit le nom et l’e-mail de ses participants. L’e-mail
          de l’organisateur n’est visible que des participants inscrits à son
          événement et des administrateurs.
        </p>
      </section>

      <section className={styles.section}>
        <h2>5. Transferts internationaux</h2>
        <p>
          La plupart de ces prestataires sont établis hors du Bénin, notamment
          aux États-Unis et dans l’Union européenne. Vos données y sont
          transmises parce que ces services sont nécessaires pour fournir le
          compte, les billets et les paiements que vous demandez, ou parce que
          vous avez accepté un service optionnel. Vous pouvez demander des
          précisions sur un transfert à l’adresse de contact.
        </p>
      </section>

      <section className={styles.section}>
        <h2>6. Durées de conservation</h2>
        <ul>
          <li>
            Compte, profil, messages, avis, favoris et notifications : jusqu’à
            la suppression du compte. Vous pouvez le supprimer à tout moment
            depuis les paramètres.
          </li>
          <li>
            Transactions, billets payés, remboursements et retraits : dix ans,
            durée de conservation des pièces comptables dans l’espace OHADA. Si
            vous supprimez votre compte, votre profil est effacé ; seuls restent
            ces documents, avec le nom et l’e-mail indiqués à l’achat.
          </li>
          <li>
            Session : 15 minutes pour le jeton d’accès, 30 jours au plus pour le
            jeton de renouvellement.
          </li>
          <li>
            Journaux techniques et rapports d’erreur : pendant la durée limitée
            fixée par nos hébergeurs et par Sentry.
          </li>
        </ul>
        <p>
          Ces durées peuvent être prolongées si la loi l’exige ou en cas de
          litige.
        </p>
      </section>

      <section className={styles.section}>
        <h2>7. Cookies et stockage local</h2>
        <ul>
          <li>
            <strong>Cookies de session</strong> (« token » et « refreshToken »)
            : nécessaires pour rester connecté, inaccessibles au JavaScript du
            navigateur, conservés 15 minutes et 30 jours au plus.
          </li>
          <li>
            <strong>Choix de cookies</strong> (« getevent_cookie_consent ») :
            retient votre réponse à la bannière pendant 180 jours.
          </li>
          <li>
            <strong>Stockage local du navigateur</strong> : garde sur votre
            appareil vos brouillons d’événement, des billets et messages
            consultables hors connexion et des préférences d’affichage.
          </li>
          <li>
            <strong>Google Maps</strong> (optionnel) : la carte et les
            suggestions d’adresses ne sont chargées qu’avec votre accord. Google
            peut alors déposer ses propres traceurs et reçoit votre adresse IP.
          </li>
          <li>
            <strong>Umami</strong> : mesure d’audience sans cookie. Il compte
            les pages vues, la page d’origine, le pays, le type d’appareil et de
            navigateur, sans conserver votre adresse IP.
          </li>
        </ul>
        <p>
          Refuser les services optionnels n’empêche pas d’utiliser GetEvent.
          Vous pouvez changer d’avis à tout moment :
        </p>
        <CookieSettingsButton />
      </section>

      <section className={styles.section}>
        <h2>8. Vos droits</h2>
        <p>
          Dans les conditions prévues par le Code du numérique béninois, vous
          pouvez demander l’accès à vos données, leur rectification, leur mise à
          jour, leur suppression, la limitation de leur utilisation ou leur
          remise dans un format réutilisable, et vous opposer à certains
          traitements. Vous pouvez aussi retirer votre consentement lorsqu’un
          traitement repose sur celui-ci, sans affecter les opérations déjà
          licitement réalisées.
        </p>
        <p>
          Envoyez votre demande à{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a> en
          précisant le droit exercé. Une preuve d’identité peut être demandée en
          cas de doute raisonnable. Vous pouvez également saisir l’Autorité de
          Protection des Données à caractère Personnel du Bénin (APDP). Si vous
          résidez dans l’Union européenne, vous pouvez aussi vous adresser à
          l’autorité de votre pays (la CNIL en France).
        </p>
      </section>

      <section className={styles.section}>
        <h2>9. Sécurité et évolution</h2>
        <p>
          GetEvent applique des mesures techniques et organisationnelles
          adaptées, notamment le chiffrement des mots de passe, des cookies de
          session protégés, des contrôles d’accès et la révocation des sessions.
          Aucun système n’étant infaillible, tout incident suspect peut être
          signalé à l’adresse de contact.
        </p>
        <p>
          Cette politique peut évoluer avec la plateforme ou la réglementation.
          La date de mise à jour figurant en tête de page permet d’identifier la
          version applicable.
        </p>
      </section>
    </LegalPage>
  );
}
