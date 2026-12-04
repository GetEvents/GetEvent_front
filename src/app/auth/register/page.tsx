import type { Metadata } from "next";
import { shareMetadata } from "@/lib/seo";
import RegisterForm from "@/components/form/RegisterForm/";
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

const Register = async () => {
  return (
    <div className={style.parentLogin}>
      <RegisterForm id={false} />
    </div>
  );
};

export default Register;
