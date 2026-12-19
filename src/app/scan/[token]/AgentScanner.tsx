"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type FormEvent } from "react";
import type { OnResultFunction } from "react-qr-reader";
import {
  validateWithScanLink,
  type ScanLinkInfo,
  type ScanValidation,
} from "@/actions/scanLinks";
import styles from "./scan.module.scss";

const QrReader = dynamic(
  () => import("react-qr-reader").then((module) => module.QrReader),
  {
    ssr: false,
    loading: () => <p className={styles.muted}>Chargement de la caméra…</p>,
  },
);

// Après ce délai, le même QR code peut être rescanné (affiche un « déjà
// utilisé » si on le représente, plutôt que de l'ignorer en silence).
const SAME_CODE_COOLDOWN_MS = 4000;

const formatDate = (value: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
};

const vibrate = (pattern: number | number[]) => {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
};

interface AgentScannerProps {
  token: string;
  info: ScanLinkInfo;
}

export default function AgentScanner({ token, info }: AgentScannerProps) {
  const busyRef = useRef(false);
  const lastCodeRef = useRef<{ code: string; at: number } | null>(null);
  const [result, setResult] = useState<ScanValidation | null>(null);
  const [validatedHere, setValidatedHere] = useState(0);
  const [manualCode, setManualCode] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);

  const processCode = async (code: string) => {
    busyRef.current = true;
    setResult(null);
    try {
      const response = await validateWithScanLink(token, code);
      setResult(response);
      if (response.error) {
        vibrate([80, 60, 80]);
      } else {
        vibrate(120);
        setValidatedHere((count) => count + 1);
      }
    } catch {
      setResult({ error: true, message: "Connexion impossible. Réessayez." });
    } finally {
      busyRef.current = false;
    }
  };

  const handleResult: OnResultFunction = (scanResult, scanError) => {
    if (scanResult && !busyRef.current) {
      const code = scanResult.getText().trim();
      if (!code) return;
      const last = lastCodeRef.current;
      if (
        last &&
        last.code === code &&
        Date.now() - last.at < SAME_CODE_COOLDOWN_MS
      ) {
        return;
      }
      lastCodeRef.current = { code, at: Date.now() };
      void processCode(code);
      return;
    }
    if (
      scanError &&
      ["NotAllowedError", "NotReadableError", "NotFoundError"].includes(
        scanError.name,
      )
    ) {
      setCameraError(
        "Caméra inaccessible. Autorisez-la dans le navigateur ou saisissez le code du billet.",
      );
    }
  };

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = manualCode.trim();
    if (!code || busyRef.current) return;
    setManualCode("");
    void processCode(code);
  };

  const date = formatDate(info.event.startDate);

  return (
    <div className={styles.agent}>
      <header className={styles.header}>
        <span className={styles.badge}>Agent : {info.label}</span>
        <h1>{info.event.title}</h1>
        <p className={styles.muted}>
          {[date, info.event.location].filter(Boolean).join(" · ")}
        </p>
        <p className={styles.counter}>
          <strong>{info.stats.validated + validatedHere}</strong> /{" "}
          {info.stats.total} entrées validées
          <span className={styles.muted}>
            {" "}
            · {validatedHere} par vous sur cet écran
          </span>
        </p>
      </header>

      {result && (
        <div
          className={`${styles.result} ${result.error ? styles.error : styles.success}`}
          role={result.error ? "alert" : "status"}
        >
          <p className={styles.resultTitle}>
            {result.error ? "✕ Refusé" : "✓ Entrée validée"}
          </p>
          {result.error ? (
            <p>{result.message}</p>
          ) : (
            <>
              {result.holder && (
                <p className={styles.holder}>{result.holder}</p>
              )}
              <p>
                {[result.ticketType, result.number].filter(Boolean).join(" · ")}
              </p>
            </>
          )}
        </div>
      )}

      {cameraError ? (
        <p className={`${styles.result} ${styles.error}`} role="alert">
          {cameraError}
        </p>
      ) : (
        <div className={styles.reader}>
          <QrReader
            constraints={{ facingMode: { ideal: "environment" } }}
            onResult={handleResult}
            scanDelay={400}
            videoId="agent-scan-camera"
          />
        </div>
      )}

      <form className={styles.manual} onSubmit={handleManualSubmit}>
        <label htmlFor="manual-code">
          Le QR code ne passe pas ? Saisissez le n° imprimé sur le billet.
        </label>
        <div className={styles.manualRow}>
          <input
            id="manual-code"
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value)}
            placeholder="N° du billet, ex. GE-7K2M-9QX4"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          <button type="submit" disabled={!manualCode.trim()}>
            Valider
          </button>
        </div>
      </form>
    </div>
  );
}
