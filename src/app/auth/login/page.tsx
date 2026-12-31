import type { Metadata } from "next";
import { shareMetadata } from "@/lib/seo";
import LoginForm from "@/components/form/LoginForm";
import { getSafeRedirect } from "@/lib/safe-redirect";
import style from "./style.module.scss";
export const metadata: Metadata = {
  title: "Connexion",
  description:
    "Connectez-vous à GetEvent pour retrouver vos billets, vos événements et vos messages.",
  alternates: { canonical: "/auth/login" },
  ...shareMetadata({
    title: "Connexion | GetEvent",
    description:
      "Connectez-vous à GetEvent pour retrouver vos billets, vos événements et vos messages.",
    path: "/auth/login",
  }),
};

interface LoginPageProps {
  searchParams: Promise<{
    from?: string | string[];
    challenge?: string | string[];
    error?: string | string[];
    verify?: string | string[];
    verified?: string | string[];
  }>;
}

const Login = async ({ searchParams }: LoginPageProps) => {
  const { from, verify, verified, challenge, error } = await searchParams;
  // Message après l'inscription (e-mail envoyé) ou après la confirmation..
  const notice =
    verified === "1" ? "verified" : verify === "sent" ? "sent" : undefined;
  return (
    <div className={style.parentLogin}>
      <LoginForm
        redirectTo={getSafeRedirect(from)}
        notice={notice}
        error={typeof error === "string" ? error : undefined}
        challengeId={typeof challenge === "string" ? challenge : undefined}
      />
    </div>
  );
};

export default Login;
