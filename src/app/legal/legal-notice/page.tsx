import type { Metadata } from "next";
import Link from "next/link";
import { shareMetadata } from "@/lib/seo";
import { LegalPage, legalStyles as styles } from "../LegalPage";

export const metadata: Metadata = {
  title: "Mentions légales",
  alternates: { canonical: "/legal/legal-notice" },
  description: "Informations légales relatives à la plateforme GetEvent.",
  ...shareMetadata({
    title: "Mentions légales | GetEvent",
    description: "Informations légales relatives à la plateforme GetEvent.",
    path: "/legal/legal-notice",
  }),
};

export default function LegalNoticePage() {
  return (
    <LegalPage
      title="Mentions légales"
      lead="Les informations d’identification, de publication et d’hébergement de la plateforme GetEvent."
    >
      <section className={styles.section}>
        <h2>1. Éditeur de la plateforme</h2>
        <p>
          La plateforme <strong>GetEvent</strong> est éditée par Migbedon
          Marcelin Tingougoui, entrepreneur individuel exerçant sous le nom
          commercial <strong>GET EVENTS</strong>.
        </p>
        <ul>
          <li>
            Forme ou statut juridique :{" "}
            <span className={styles.placeholder}>
              entrepreneur individuel (personne physique)
            </span>
          </li>
          <li>
            Adresse du principal établissement :{" "}
            <span className={styles.placeholder}>
              Maison Migbedon Marcelin Tingougoui, Yehouemey, Azovè, Aplahoué,
              Couffo, Bénin
            </span>
          </li>
          <li>
            Registre du commerce et du crédit mobilier (RCCM) :{" "}
            <span className={styles.placeholder}>
              Aplahoué n° RB/APL/26 A 5745, immatriculation du 27 novembre 2026
            </span>
          </li>
          <li>
            Identifiant fiscal unique (IFU) :{" "}
            <span className={styles.placeholder}>0202616799161</span>
          </li>
          <li>
            Téléphone :{" "}
            <span className={styles.placeholder}>+229 01 45 25 52 82</span>
          </li>
          <li>
            E-mail :{" "}
            <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>2. Direction de la publication</h2>
        <p>
          Le directeur de la publication est{" "}
          <strong>Migbedon Marcelin Tingougoui</strong>. Il peut être contacté à
          l’adresse{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>.
        </p>
      </section>

      <section className={styles.section}>
        <h2>3. Hébergement et prestataires techniques</h2>
        <ul>
          <li>
            Site web : <strong>Netlify, Inc.</strong>, 101 2nd Street, San
            Francisco, CA 94105, États-Unis – support@netlify.com
          </li>
          <li>
            API : <strong>Render Services, Inc.</strong>, 525 Brannan Street,
            Suite 300, San Francisco, CA 94107, États-Unis – support@render.com
          </li>
          <li>
            Base de données : <strong>Supabase, Inc.</strong>, 3500 S. DuPont
            Highway, Dover, DE 19901, États-Unis – serveurs situés dans l’Union
            européenne (Irlande)
          </li>
          <li>
            Images : <strong>Cloudinary</strong>, 6201 America Center Drive,
            Suite 220, San Jose, CA 95002, États-Unis – support@cloudinary.com
          </li>
        </ul>
        <p>
          Les paiements sont traités par <strong>FedaPay</strong>. La liste
          complète des prestataires qui reçoivent des données figure dans la{" "}
          <Link href="/legal/privacy-policy">politique de confidentialité</Link>
          .
        </p>
      </section>

      <section className={styles.section}>
        <h2>4. Propriété intellectuelle</h2>
        <p>
          La structure, l’identité visuelle, les textes, éléments graphiques,
          logiciels et bases de données propres à GetEvent sont protégés par les
          règles applicables à la propriété intellectuelle. Toute reproduction,
          adaptation ou exploitation non autorisée est interdite, sauf exception
          prévue par la loi ou autorisation écrite préalable.
        </p>
        <p>
          Les organisateurs restent titulaires des droits sur les contenus
          qu’ils publient et garantissent disposer des autorisations nécessaires
          à leur diffusion sur GetEvent.
        </p>
      </section>

      <section className={styles.section}>
        <h2>5. Droit applicable et contact</h2>
        <p>
          La plateforme est soumise au droit de la République du Bénin,
          notamment à la loi n° 2017-20 du 20 avril 2018 portant Code du
          numérique, telle que modifiée par la loi n° 2020-35 du 6 janvier 2021.
          Pour toute question ou signalement, écrivez à{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>.
        </p>
        <p>
          Textes officiels :{" "}
          <a
            href="https://sgg.gouv.bj/doc/loi-2017-20/"
            target="_blank"
            rel="noreferrer"
          >
            Code du numérique
          </a>{" "}
          et{" "}
          <a
            href="https://sgg.gouv.bj/doc/loi-2020-35/"
            target="_blank"
            rel="noreferrer"
          >
            loi modificative n° 2020-35
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
