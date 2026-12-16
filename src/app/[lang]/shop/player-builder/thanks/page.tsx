import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/Container";
import { resolveUrlLang } from "@/i18n";
import { ShopError } from "@/modules/shop/errors";
import { playerFeatureOrderStatus } from "@/modules/shop/services/player-builder";
import { formatMoney } from "@/modules/shop/ui/format";
import { requireAccountCustomer } from "@/modules/shop/ui/store/account-server";
import { shopPath } from "@/modules/shop/ui/store/copy";
import { playerBuilderCopy, playerBuilderPath } from "@/modules/shop/ui/store/copy-player-builder";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Back from Stripe Checkout. Shows server state only (the webhook grants, never this page). */
export default async function PlayerBuilderThanksPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ order?: string }>;
}) {
  const { lang } = await params;
  const { order: orderId } = await searchParams;
  const urlLang = resolveUrlLang(lang);
  const t = playerBuilderCopy(urlLang);
  if (!orderId || !UUID.test(orderId)) notFound();
  const customer = await requireAccountCustomer(urlLang, `${playerBuilderPath(urlLang)}/thanks?order=${orderId}`);
  let order;
  try {
    order = await playerFeatureOrderStatus(customer.id, orderId);
  } catch (e) {
    if (e instanceof ShopError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const paid = ["PAID", "FULFILLED", "PARTIALLY_REFUNDED"].includes(order.status);
  const playerId = order.items[0]?.targetPlayerId ?? null;

  return (
    <section className="py-12 sm:py-16 lg:py-20">
      <Container className="max-w-2xl">
        <h1 className="font-display text-4xl font-bold tracking-tight text-neutral-950">{t.thanksTitle}</h1>
        <p className="mt-4 text-lg text-neutral-600">
          {paid ? t.thanksPaid(order.orderNumber) : order.status === "PENDING_PAYMENT" ? t.thanksPending(order.orderNumber) : t.thanksOther(order.orderNumber)}
        </p>
        <ul className="mt-8 flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-5 text-sm">
          {order.items.map((i, n) => (
            <li key={n} className="flex justify-between gap-3">
              <span>{i.titleSnapshot}</span>
              <span className="shrink-0 tabular-nums">{formatMoney(i.chargedCents, order.currency, urlLang)}</span>
            </li>
          ))}
          <li className="mt-2 flex justify-between gap-3 border-t border-neutral-200 pt-3 font-semibold">
            <span>{order.items[0]?.targetPlayerNameSnapshot ?? ""}</span>
            <span className="tabular-nums">{formatMoney(order.totalCents, order.currency, urlLang)}</span>
          </li>
        </ul>
        <div className="mt-8 flex flex-wrap gap-4">
          {playerId && (
            <Link href={shopPath(urlLang, `/account/players/${playerId}`)} className="rounded-full bg-neutral-950 px-6 py-2.5 text-sm font-semibold text-white">
              {t.backToPlayer}
            </Link>
          )}
          <Link href={playerBuilderPath(urlLang)} className="rounded-full border border-neutral-300 px-6 py-2.5 text-sm font-semibold text-neutral-950">
            {t.backToBuilder}
          </Link>
        </div>
      </Container>
    </section>
  );
}
