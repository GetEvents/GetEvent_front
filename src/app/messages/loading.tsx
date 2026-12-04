import styles from "./style.module.scss";

// Nombre de conversations fictives affichées pendant le chargement.
const PLACEHOLDER_ROWS = 6;

/**
 * Écran d'attente de la page Messages, envoyé tout de suite en streaming :
 * la mise en page de la messagerie s'affiche (titre, recherche, liste en
 * blocs gris) pendant que le serveur charge les conversations, au lieu de
 * la simple barre de chargement générale du site.
 */
export default function MessagesLoading() {
  return (
    <main
      className={styles.workspacePage}
      aria-busy="true"
      aria-label="Chargement des messages"
    >
      <div className={styles.shell}>
        <section className={styles.listPane}>
          <div className={styles.listHeader}>
            <div className={styles.listTitleRow}>
              <h1 className={styles.listTitle}>Messages</h1>
              <span className={`${styles.skeleton} ${styles.skeletonBadge}`} />
            </div>
            <div className={`${styles.skeleton} ${styles.skeletonSearch}`} />
          </div>

          <ul className={styles.convList}>
            {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => (
              <li key={index} className={styles.skeletonRow}>
                <span
                  className={`${styles.skeleton} ${styles.skeletonAvatar}`}
                />
                <span className={styles.skeletonLines}>
                  <span
                    className={`${styles.skeleton} ${styles.skeletonLine}`}
                  />
                  <span
                    className={`${styles.skeleton} ${styles.skeletonLineShort}`}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Ordinateur : colonne du fil, vide pendant le chargement. */}
        <section className={styles.threadPane} aria-hidden="true" />
      </div>
    </main>
  );
}
