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
  searchParams: Promise<{ from?: string | string[] }>;
}

const Login = async ({ searchParams }: LoginPageProps) => {
  const { from } = await searchParams;
  return (
    <div className={style.parentLogin}>
      <LoginForm redirectTo={getSafeRedirect(from)} />
    </div>
  );
};

export default Login;
