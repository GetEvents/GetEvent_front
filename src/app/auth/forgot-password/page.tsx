import type { Metadata } from "next";
import ForgotPasswordForm from "@/components/form/PasswordRecoveryForm/ForgotPasswordForm";
import styles from "../login/style.module.scss";

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <div className={styles.parentLogin}>
      <ForgotPasswordForm />
    </div>
  );
}
