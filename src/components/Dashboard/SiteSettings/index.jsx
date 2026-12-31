"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getSiteSettingsList, updateSiteSetting } from "@/actions/payment";
import { useNotification } from "@/components/Notification/NotificationProvider";
import styles from "./style.module.scss";

const QUERY_KEY = ["site-settings", "admin"];
const MESSAGE_MAX_LENGTH = 200;

const GROUPS = [
  {
    title: "Ventes et retraits",
    items: [
      {
        key: "purchases",
        label: "Achats de billets",
        hint: "Désactivé : plus aucun nouvel achat payant. Les événements restent visibles, les réservations gratuites aussi, et un paiement déjà commencé peut se terminer.",
      },
      {
        key: "payouts",
        label: "Retraits des organisateurs",
        hint: "Désactivé : aucun nouveau retrait. Les soldes sont conservés.",
      },
      {
        key: "payout_delay",
        label: "Attendre 24 h avant le retrait",
        hint: "Activé : les ventes sont retirables 24 h après la fin de l'événement, ce qui laisse le temps de rembourser en cas de problème. Désactivé : dès la fin, pour tous les événements. Pour un seul événement, passez par l'onglet Événements.",
      },
    ],
  },
  {
    title: "Opérateurs du Bénin",
    note: "À couper si un opérateur est en panne : il disparaît des paiements et des retraits.",
    items: [
      { key: "operator_mtn", label: "MTN" },
      { key: "operator_moov", label: "Moov" },
      { key: "operator_celtiis", label: "Celtiis" },
    ],
  },
  {
    title: "Autres moyens de paiement",
    items: [
      {
        key: "other_country",
        label: "Bouton « Autre pays »",
        hint: "Ouvre la page FedaPay pour payer avec un opérateur étranger.",
      },
      {
        key: "card_payments",
        label: "Carte bancaire",
        hint: "Affiche Visa et Mastercard sur tout le site. À activer seulement quand FedaPay a accepté la carte sur votre compte : ce bouton ne l'active pas chez FedaPay.",
      },
    ],
  },
];

const formatDate = (value) =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Africa/Porto-Novo",
  }).format(new Date(value));

function LastChange({ setting }) {
  if (!setting.updatedAt) return null;
  return (
    <p className={styles.note}>
      Modifié le {formatDate(setting.updatedAt)}
      {setting.updatedBy ? ` par ${setting.updatedBy}` : ""}.
    </p>
  );
}

function SettingRow({ item, setting, disabled, onToggle }) {
  const labelId = `setting-${item.key}`;
  return (
    <div className={styles.row}>
      <div className={styles.text}>
        <p id={labelId} className={styles.label}>
          {item.label}
        </p>
        {item.hint && (
          <p id={`${labelId}-hint`} className={styles.note}>
            {item.hint}
          </p>
        )}
        <LastChange setting={setting} />
      </div>
      <div className={styles.control}>
        <span aria-hidden="true">
          {setting.enabled ? "Activé" : "Désactivé"}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={setting.enabled}
          aria-labelledby={labelId}
          aria-describedby={item.hint ? `${labelId}-hint` : undefined}
          className={styles.switch}
          disabled={disabled}
          onClick={onToggle}
        />
      </div>
    </div>
  );
}

/** Message affiché en haut du site. */
function AnnouncementForm({ setting, disabled, onSave }) {
  const [text, setText] = useState(setting.value || "");
  const isPublished = setting.enabled && text.trim() === setting.value;

  return (
    <form
      className={styles.group}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(true, text);
      }}
    >
      <h4 className={styles.groupTitle}>Message d&apos;information</h4>
      <label htmlFor="site-announcement" className={styles.note}>
        Affiché en haut de toutes les pages, par exemple avant une maintenance.
      </label>
      <textarea
        id="site-announcement"
        className={styles.textarea}
        rows={3}
        maxLength={MESSAGE_MAX_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={disabled}
      />
      <p className={styles.note}>
        {text.length} / {MESSAGE_MAX_LENGTH} caractères.{" "}
        {setting.enabled ? "Message affiché." : "Aucun message affiché."}
      </p>
      <LastChange setting={setting} />
      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.primary}
          disabled={disabled || !text.trim() || isPublished}
        >
          Afficher
        </button>
        {setting.enabled && (
          <button
            type="button"
            className={styles.secondary}
            disabled={disabled}
            onClick={() => onSave(false, text)}
          >
            Masquer
          </button>
        )}
      </div>
    </form>
  );
}

/** Réglages du site réservés aux administrateurs. */
export default function SiteSettings() {
  const queryClient = useQueryClient();
  const { notify } = useNotification();
  const [isSaving, setIsSaving] = useState(false);
  const { data, isLoading, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getSiteSettingsList,
    staleTime: 0,
  });
  const settings = data?.success
    ? Object.fromEntries(data.settings.map((item) => [item.key, item]))
    : null;

  const save = async (key, enabled, value) => {
    setIsSaving(true);
    try {
      const result = await updateSiteSetting(key, enabled, value);
      if (result.success) {
        queryClient.setQueryData(QUERY_KEY, (current) => ({
          ...current,
          settings: current.settings.map((item) =>
            item.key === key ? result.setting : item,
          ),
        }));
      }
      notify(result.message, result.success ? "success" : "error");
    } catch {
      notify("Le réglage n'a pas pu être enregistré.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className={styles.card}>
      <h3 className={styles.title}>Réglages du site</h3>

      {isLoading && <p className={styles.note}>Chargement…</p>}

      {!isLoading && !settings && (
        <div role="alert">
          <p className={styles.note}>
            {data?.message || "Les réglages n'ont pas pu être lus."}
          </p>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => refetch()}
          >
            Réessayer
          </button>
        </div>
      )}

      {settings && (
        <>
          {GROUPS.map((group) => (
            <div key={group.title} className={styles.group}>
              <h4 className={styles.groupTitle}>{group.title}</h4>
              {group.note && <p className={styles.note}>{group.note}</p>}
              {/* Un réglage inconnu d'une API plus ancienne n'est pas affiché. */}
              {group.items
                .filter((item) => settings[item.key])
                .map((item) => (
                  <SettingRow
                    key={item.key}
                    item={item}
                    setting={settings[item.key]}
                    disabled={isSaving}
                    onToggle={() => save(item.key, !settings[item.key].enabled)}
                  />
                ))}
            </div>
          ))}
          <AnnouncementForm
            setting={settings.announcement}
            disabled={isSaving}
            onSave={(enabled, text) => save("announcement", enabled, text)}
          />
        </>
      )}
    </section>
  );
}
