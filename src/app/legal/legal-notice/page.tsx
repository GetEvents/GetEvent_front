import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { shareMetadata } from "@/lib/seo";
import { LegalPage, LegalSection, legalStyles as styles } from "../LegalPage";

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

const PUBLISHER = [
  {
    label: "Statut juridique",
    value: "Entrepreneur individuel (personne physique)",
  },
  {
    label: "Adresse du principal établissement",
    value: "Yehouemey, Azovè, Aplahoué, Couffo, Bénin",
  },
  {
    label: "Registre du commerce (RCCM)",
    value: "Aplahoué n° RB/APL/26 A 5745",
    detail: "Immatriculation du 27 novembre 2026",
  },
  { label: "Identifiant fiscal unique (IFU)", value: "0202616799161" },
  { label: "Téléphone", value: "+229 01 45 25 52 82" },
  {
    label: "E-mail",
    value: <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>,
  },
];

const HOSTS = [
  {
    label: "Site web",
    value: "Netlify, Inc.",
    detail:
      "101 2nd Street, San Francisco, CA 94105, États-Unis – support@netlify.com",
  },
  {
    label: "API et base de données",
    value: "IONOS SARL",
    detail:
      "7, place de la Gare, BP 70109, 57200 Sarreguemines Cedex, France – 0970 808 911 – info@ionos.fr",
  },
  {
    label: "Images",
    value: "Cloudinary",
    detail:
      "6201 America Center Drive, Suite 220, San Jose, CA 95002, États-Unis – support@cloudinary.com",
  },
];

function Facts({
  rows,
}: {
  rows: { label: string; value: ReactNode; detail?: string }[];
}) {
  return (
    <dl className={styles.facts}>
      {rows.map(({ label, value, detail }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {detail && <span>{detail}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function LegalNoticePage() {
  return (
    <LegalPage
      current="/legal/legal-notice"
      title="Mentions légales"
      lead="Les informations d’identification, de publication et d’hébergement de la plateforme GetEvent."
    >
      <LegalSection title="1. Éditeur de la plateforme">
        <p>
          La plateforme <strong>GetEvent</strong> est éditée par Migbedon
          Marcelin Tingougoui, entrepreneur individuel exerçant sous le nom
          commercial <strong>GET EVENTS</strong>.
        </p>
        <Facts rows={PUBLISHER} />
      </LegalSection>

      <LegalSection title="2. Direction de la publication">
        <p>
          L’éditeur de la plateforme est aussi le directeur de la publication.
          Il peut être contacté à l’adresse{" "}
          <a href="mailto:contact@getevents.fr">contact@getevents.fr</a>.
        </p>
      </LegalSection>

      <LegalSection title="3. Hébergement et prestataires techniques">
        <Facts rows={HOSTS} />
        <p>
          Les paiements sont traités par <strong>FedaPay</strong>. La liste
          complète des prestataires qui reçoivent des données figure dans la{" "}
          <Link href="/legal/privacy-policy">politique de confidentialité</Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="4. Propriété intellectuelle">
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
      </LegalSection>

      <LegalSection title="5. Droit applicable et contact">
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
      </LegalSection>
    </LegalPage>
  );
}
