import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Children, isValidElement, type ReactNode } from "react";
import { TERMS_VERSION, TERMS_VERSION_LABEL } from "@/lib/legal";
import ScrollToSection from "./ScrollToSection";
import styles from "./LegalPage.module.scss";

const DOCUMENTS = [
  { href: "/legal/legal-notice", label: "Mentions légales" },
  { href: "/legal/privacy-policy", label: "Confidentialité" },
  { href: "/legal/terms-of-use", label: "Conditions d’utilisation" },
] as const;

/** « 5. Paiements et remboursements » → « paiements-et-remboursements ». */
const toAnchor = (title: string) =>
  title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Une partie du document, reprise dans le sommaire. */
export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section} id={toAnchor(title)}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function LegalPage({
  current,
  title,
  lead,
  children,
}: {
  current: (typeof DOCUMENTS)[number]["href"];
  title: string;
  lead: string;
  children: ReactNode;
}) {
  const summary = Children.toArray(children).flatMap((child) =>
    isValidElement<{ title?: string }>(child) && child.props.title
      ? [child.props.title]
      : [],
  );
  const summaryLinks = summary.map((entry) => (
    <a href={`#${toAnchor(entry)}`} key={entry}>
      {entry}
    </a>
  ));

  return (
    <main className={styles.page}>
      <ScrollToSection />
      <article>
        <header className={styles.hero}>
          <div className={styles.inner}>
            <nav aria-label="Fil d’Ariane" className={styles.breadcrumb}>
              <Link href="/">Accueil</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span aria-current="page">{title}</span>
            </nav>
            <h1>{title}</h1>
            <p className={styles.lead}>{lead}</p>
            <p className={styles.updated}>
              Mise à jour :{" "}
              <time dateTime={TERMS_VERSION}>{TERMS_VERSION_LABEL}</time>
            </p>
            <nav className={styles.documents} aria-label="Documents juridiques">
              {DOCUMENTS.map(({ href, label }) => (
                <Link
                  href={href}
                  key={href}
                  aria-current={href === current ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </header>

        <div className={styles.body}>
          <details className={styles.summaryMobile}>
            <summary>Sommaire</summary>
            <nav aria-label="Sommaire">{summaryLinks}</nav>
          </details>
          <nav className={styles.summary} aria-label="Sommaire">
            <strong>Sommaire</strong>
            {summaryLinks}
          </nav>
          <div className={styles.content}>{children}</div>
        </div>
      </article>
    </main>
  );
}

export const legalStyles = styles;
