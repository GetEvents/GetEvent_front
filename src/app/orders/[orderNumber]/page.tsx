import type { Metadata } from "next";
import Link from "next/link";
import { guestOrders } from "@/services/api/guestOrders";
import GuestOrder, { type GuestOrderData } from "./GuestOrder";
import style from "@/app/tickets/style.module.scss";
import verify from "@/app/tickets/verify/verify.module.scss";

export const metadata: Metadata = {
  title: "Ma commande",
  robots: { index: false, follow: false },
  // Le lien donne accès aux billets : il ne part pas vers d'autres sites.
  referrer: "no-referrer",
};

type Props = {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ exp?: string | string[]; sig?: string | string[] }>;
};

/** Commande passée sans compte, ouverte par le lien reçu par e-mail. */
export default async function GuestOrderPage({ params, searchParams }: Props) {
  const { orderNumber } = await params;
  const { exp, sig } = await searchParams;
  const access = {
    orderNumber,
    exp: String(exp ?? ""),
    sig: String(sig ?? ""),
  };
  const response = await guestOrders.get(access);
  const order = response.success
    ? (response.data as { data: GuestOrderData }).data
    : null;

  return (
    <main className={`${style.parent_container} ${verify.page}`}>
      <header className={style.header_section}>
        <div className={style.header_content}>
          <div className={style.header_text}>
            <h1 className={style.main_title}>
              {order ? "Votre commande" : "Commande indisponible"}
            </h1>
            <p className={style.description}>
              {order
                ? `${order.orderNumber}, au nom de ${order.buyerName}.`
                : response.success
                  ? ""
                  : response.error}
            </p>
          </div>
        </div>
      </header>
      <section className={style.content_section}>
        {order ? (
          <GuestOrder access={access} order={order} />
        ) : (
          <p>
            Ouvrez le lien reçu par e-mail avec vos billets, ou{" "}
            <Link href="/events">revenez aux événements</Link>.
          </p>
        )}
      </section>
    </main>
  );
}
