import type { Metadata } from "next";
import { shareMetadata } from "@/lib/seo";
import RegisterForm from "@/components/form/RegisterForm/";
import { getSafeRedirect } from "@/lib/safe-redirect";
// Même conteneur centré que la connexion et le mot de passe oublié.
import style from "../login/style.module.scss";

export const metadata: Metadata = {
  title: "Créer un compte",
  description:
    "Créez votre compte GetEvent gratuitement pour réserver vos places ou vendre les billets de vos événements.",
  alternates: { canonical: "/auth/register" },
  ...shareMetadata({
    title: "Créer un compte | GetEvent",
    description:
      "Créez votre compte GetEvent gratuitement pour réserver vos places ou vendre les billets de vos événements.",
    path: "/auth/register",
  }),
};

interface RegisterPageProps {
  searchParams: Promise<{
    from?: string | string[];
    role?: string | string[];
  }>;
}

const Register = async ({ searchParams }: RegisterPageProps) => {
  const { from, role } = await searchParams;
  const roleValue = Array.isArray(role) ? role[0] : role;
  return (
    <div className={style.parentLogin}>
      <RegisterForm
        id={false}
        redirectTo={getSafeRedirect(from)}
        defaultRole={roleValue === "ORGANISATEUR" ? "ORGANISATEUR" : undefined}
      />
    </div>
  );
};

export default Register;
