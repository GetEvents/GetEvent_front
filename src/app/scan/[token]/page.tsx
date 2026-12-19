import { getScanLinkInfo } from "@/actions/scanLinks";
import AgentScanner from "./AgentScanner";
import styles from "./scan.module.scss";

/** Page de l'agent d'accueil : ouverte par un lien de scan, sans compte. */
export default async function ScanPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await getScanLinkInfo(token);

  if (result.error) {
    return (
      <main className={styles.page}>
        <section className={styles.invalid} role="alert">
          <h1>Lien de scan inutilisable</h1>
          <p>{result.message}</p>
          <p className={styles.muted}>
            Ce lien a peut-être été révoqué ou l’événement est terminé. Demandez
            un nouveau lien à l’organisateur.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <AgentScanner token={token} info={result.info} />
    </main>
  );
}
