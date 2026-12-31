"use client";
import {
  useCardPayments,
  useSiteSettings,
} from "@/context/SiteSettingsContext";
import { useState } from "react";
import { Plus } from "lucide-react";
import styles from "./FAQ.module.scss";

const CATEGORIES = ["Tout", "Billets", "Paiement", "Organisateurs"];

// Questions fréquentes : réponses alignées sur le fonctionnement réel de la
// plateforme (paiement FedaPay, billets QR code, rappel la veille).
const getFaqItems = (cardPayments, payoutDelay) => [
  {
    id: 1,
    question: "Comment est-ce que je reçois mon billet ?",
    answer:
      "Dès que la réservation ou le paiement est confirmé, votre billet avec son QR code apparaît dans « Mes billets » et vous recevez un e-mail avec un lien pour le télécharger en PDF.",
    category: "Billets",
  },
  {
    id: 10,
    question: "Faut-il un compte pour réserver ?",
    answer:
      "Non. Votre prénom, votre nom et votre e-mail suffisent : vous recevez vos billets et un lien pour les retrouver ou les annuler. Si vous créez un compte plus tard avec la même adresse, vos billets y apparaissent.",
    category: "Billets",
  },
  {
    id: 2,
    question: "Dois-je imprimer mon billet ?",
    answer:
      "Non. Présentez le QR code sur votre téléphone à l'entrée. Le billet PDF reste disponible si vous préférez l'imprimer.",
    category: "Billets",
  },
  {
    id: 3,
    question: "Quels moyens de paiement sont acceptés ?",
    answer: `Le paiement passe par FedaPay : Mobile Money (MTN, Moov, Celtiis)${cardPayments ? " et carte bancaire" : ""}. Les événements gratuits ne demandent aucun paiement.`,
    category: "Paiement",
  },
  {
    id: 4,
    question: "Mon paiement a échoué, que faire ?",
    answer:
      "Aucun billet n'est émis sans paiement confirmé. Revenez sur la fiche de l'événement pour relancer l'achat ; vos places restent bloquées quelques minutes pendant le paiement.",
    category: "Paiement",
  },
  {
    id: 5,
    question: "Puis-je acheter plusieurs places ?",
    answer:
      "Oui, jusqu'à 10 places par personne et par événement. Chaque place reçoit son propre QR code ; si l'événement est nominatif, vous indiquez le nom de chaque participant.",
    category: "Billets",
  },
  {
    id: 6,
    question: "Comment publier un événement ?",
    answer:
      "Créez un compte organisateur, puis renseignez le titre, la date, le lieu, la capacité et le tarif. Vous pouvez ajouter plusieurs types de billets (Standard, VIP…) depuis la page de modification.",
    category: "Organisateurs",
  },
  {
    id: 7,
    question: "Quand l'organisateur reçoit-il l'argent des ventes ?",
    answer: `Chaque paiement confirmé crédite le solde de l'organisateur. La commission est de 5 % par billet vendu : en publiant, il choisit de la payer lui-même ou de l'ajouter au prix payé par les participants. Les ventes d'un événement deviennent retirables ${payoutDelay ? "24 h après" : "dès"} sa fin : l'organisateur demande alors le retrait vers son numéro Mobile Money depuis son tableau de bord. Cette attente permet de rembourser les participants si l'événement est annulé.`,
    category: "Organisateurs",
  },
  {
    id: 9,
    question: "Comment fonctionnent les remboursements ?",
    answer:
      "Si l'organisateur annule l'événement ou votre inscription, votre billet est remboursé à 100 %. Si vous vous désistez avant le début de l'événement, vous êtes aussi remboursé à 100 % dans les 15 jours ouvrables suivant l'achat. Ensuite, la commission GetEvent n'est pas remboursée et les conditions de l'organisateur s'appliquent.",
    category: "Billets",
  },
  {
    id: 8,
    question: "Comment vérifier qu'un billet est authentique ?",
    answer:
      "L'organisateur scanne le QR code à l'entrée depuis son espace. Chacun peut aussi vérifier un numéro de billet ou de commande sur la page « Vérifier un billet ».",
    category: "Billets",
  },
];

export default function FAQSection() {
  const faqItems = getFaqItems(
    useCardPayments(),
    useSiteSettings().payoutDelay,
  );
  const [openItem, setOpenItem] = useState(null);
  const [category, setCategory] = useState("Tout");

  const visibleItems =
    category === "Tout"
      ? faqItems
      : faqItems.filter((item) => item.category === category);

  const toggleItem = (id) => setOpenItem(openItem === id ? null : id);

  return (
    <div className={styles.faqSection}>
      <div className={styles.layout}>
        <header className={styles.header}>
          <h2 className={styles.title}>Questions fréquentes</h2>
          <p className={styles.caption}>
            Billets, paiement et organisation : les réponses aux questions que
            l&apos;on nous pose le plus souvent.
          </p>

          <div
            className={styles.filters}
            role="group"
            aria-label="Filtrer les questions"
          >
            {CATEGORIES.map((name) => (
              <button
                key={name}
                type="button"
                className={`${styles.filter} ${
                  category === name ? styles.filterActive : ""
                }`}
                aria-pressed={category === name}
                onClick={() => {
                  setCategory(name);
                  setOpenItem(null);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </header>

        <ul className={styles.list}>
          {visibleItems.map((item) => {
            const isOpen = openItem === item.id;
            const answerId = `faq-answer-${item.id}`;
            return (
              <li
                key={item.id}
                className={`${styles.item} ${isOpen ? styles.open : ""}`}
              >
                <h3 className={styles.questionHeading}>
                  <button
                    type="button"
                    className={styles.question}
                    aria-expanded={isOpen}
                    aria-controls={answerId}
                    onClick={() => toggleItem(item.id)}
                  >
                    <span className={styles.questionText}>
                      <span className={styles.itemCategory}>
                        {item.category}
                      </span>
                      {item.question}
                    </span>
                    <span className={styles.toggle} aria-hidden="true">
                      <Plus size={18} />
                    </span>
                  </button>
                </h3>
                <div
                  id={answerId}
                  role="region"
                  className={styles.answerWrapper}
                  hidden={!isOpen}
                >
                  <p className={styles.answer}>{item.answer}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
