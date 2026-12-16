import "server-only";
import { createHash } from "node:crypto";
import type { Customer, Order, Prisma } from "@/generated/shop-prisma/client";
import {
  PLAYER_BASE, PlayerOptionsError, quotePlayerOptions, type PlayerOptionsQuote,
} from "../domain/player-options";
import { maskRegistrationCode } from "../domain/software-status";
import { shopConfig } from "../config";
import { shopDb } from "../db";
import { ShopError, notFound } from "../errors";
import { audit } from "./audit";
import { ensureStripeCustomer, formatOrderNumber } from "./checkout";
import { playerDisplayName } from "./music-licenses";
import { reconcileOrderPayment } from "./payment-reconcile";
import { playerOwnedFeatures } from "./player-licenses";
import { writeBillingSnapshot } from "./profile";
import { stripe } from "./stripe";

/**
 * "Build your DecapPlayer" (Tony, 2026-12-16): the buyer ticks licence options for ONE of their
 * registered players (licence v1, `.decapreq`), pays them on a Stripe Checkout page, and the
 * player's licence order gets the features (`decaplic issue --features`).
 *
 * The price is ALWAYS recomputed here from `domain/player-options.ts`; the browser only sends
 * the chosen option IDs. Options the player already owns are charged 0. The money side is a
 * normal shop Order (one PLAYER_FEATURES line per new option, billing snapshot, receipt,
 * webhook fulfilment); the shop still never makes a licence (C7 rule 5).
 */

const PENDING_REUSE_MS = 23 * 3600 * 1000;

const builderPlayerWhere = (customerId: string) => ({
  customerId,
  licensePlayerId: { not: null },
  status: { in: ["PENDING" as const, "ACTIVE" as const] },
});

const playerSelect = {
  id: true, friendlyName: true, registrationCode: true, status: true, playerType: { select: { name: true } },
} satisfies Prisma.RegisteredPlayerSelect;

/** The customer's players that can get a licence, each with what it already owns. */
export async function builderPlayersForCustomer(customerId: string) {
  const rows = await shopDb().registeredPlayer.findMany({
    where: builderPlayerWhere(customerId),
    select: playerSelect,
    orderBy: { createdAt: "asc" },
  });
  return Promise.all(rows.map(async (p) => ({
    id: p.id,
    name: playerDisplayName(p),
    maskedRegistration: maskRegistrationCode(p.registrationCode),
    status: p.status,
    owned: await playerOwnedFeatures(p.id),
  })));
}

async function requireBuilderPlayer(customerId: string, playerId: string) {
  const p = await shopDb().registeredPlayer.findFirst({ where: { id: playerId, ...builderPlayerWhere(customerId) }, select: playerSelect });
  if (!p) throw new ShopError("PLAYER_REQUIRED", "Choose one of your registered players (register it first with its .decapreq file)");
  return p;
}

/** Server-side quote for one of the customer's players. Unknown IDs and unmet requirements throw. */
export async function quoteForPlayer(customerId: string, playerId: string, selected: string[]): Promise<PlayerOptionsQuote> {
  await requireBuilderPlayer(customerId, playerId);
  try {
    return quotePlayerOptions({ selected, owned: await playerOwnedFeatures(playerId) });
  } catch (e) {
    if (e instanceof PlayerOptionsError) throw new ShopError("VALIDATION_FAILED", e.message, e.details);
    throw e;
  }
}

function builderHash(playerId: string, q: PlayerOptionsQuote) {
  return createHash("sha256")
    .update(JSON.stringify({ kind: "PLAYER_FEATURES", playerId, newFeatures: q.newFeatures, lines: q.lines.map((l) => [l.id, l.chargedCents]), total: q.totalCents, currency: q.currency }))
    .digest("hex");
}

/**
 * Creates (or reuses) the pending Order for the chosen options. Not paid yet: nothing is
 * granted until the Stripe webhook fulfils it. Other unpaid builder orders of the customer are
 * cancelled (one open choice at a time).
 */
export async function createPlayerFeatureOrder(customer: Customer, input: { playerId: string; features: string[] }) {
  const player = await requireBuilderPlayer(customer.id, input.playerId);
  const quote = await quoteForPlayer(customer.id, player.id, input.features);
  if (quote.totalCents <= 0 || quote.newFeatures.length === 0) {
    throw new ShopError("ALREADY_OWNED", "This player already has everything you chose. Tick a new option to order it.");
  }
  const hash = builderHash(player.id, quote);
  const playerName = playerDisplayName(player);
  const masked = maskRegistrationCode(player.registrationCode);
  const db = shopDb();

  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`player-builder:${customer.id}`}))`;
    const pending = await tx.order.findMany({
      where: { customerId: customer.id, status: "PENDING_PAYMENT", items: { some: { itemType: "PLAYER_FEATURES" } } },
      orderBy: { createdAt: "desc" },
    });
    const reusable = pending.find((o) => o.pricingHash === hash && o.createdAt.getTime() > Date.now() - PENDING_REUSE_MS);
    const stale = pending.filter((o) => o !== reusable);
    if (stale.length) {
      await tx.order.updateMany({ where: { id: { in: stale.map((o) => o.id) }, status: "PENDING_PAYMENT" }, data: { status: "CANCELED", canceledAt: new Date() } });
    }
    if (reusable) return { order: reusable, quote, staleSessionIds: stale.map((o) => o.stripeCheckoutSessionId).filter(Boolean) as string[] };

    const order = await tx.order.create({
      data: {
        customerId: customer.id,
        currency: quote.currency,
        retailTotalCents: quote.totalCents,
        discountCents: 0,
        totalCents: quote.totalCents,
        pricingHash: hash,
        pricingSnapshot: JSON.parse(JSON.stringify({ kind: "PLAYER_FEATURES", playerId: player.id, playerName, quote })) as Prisma.InputJsonValue,
        customerEmailSnapshot: customer.email,
      },
    });
    await writeBillingSnapshot(tx, order.id, customer);
    const lines = quote.lines.filter((l) => !l.owned && l.chargedCents > 0);
    for (const [position, l] of lines.entries()) {
      await tx.orderItem.create({
        data: {
          orderId: order.id,
          position,
          itemType: "PLAYER_FEATURES",
          skuSnapshot: `DECAPPLAYER-${l.id.toUpperCase()}`,
          titleSnapshot: l.id === PLAYER_BASE.id ? "DecapPlayer (base)" : `DecapPlayer option: ${l.label}`,
          retailValueCents: l.listPriceCents,
          chargedCents: l.chargedCents,
          playerFeatures: [l.id],
          targetPlayerId: player.id,
          targetPlayerNameSnapshot: playerName,
          targetRegistrationMaskedSnapshot: masked,
        },
      });
    }
    await audit({ type: "CUSTOMER", customerId: customer.id }, "player_builder.order", { type: "Order", id: order.id }, {
      playerId: player.id, newFeatures: quote.newFeatures, totalCents: quote.totalCents,
    }, tx);
    return { order, quote, staleSessionIds: stale.map((o) => o.stripeCheckoutSessionId).filter(Boolean) as string[] };
  });
}

/**
 * The hosted Stripe Checkout page for a builder order. The PaymentIntent carries the order id
 * in its metadata, so the existing `payment_intent.succeeded` webhook fulfils it (amount and
 * currency are checked against the order there).
 */
export async function checkoutUrlForPlayerOrder(customer: Customer, order: Order, opts: { lang: string; playerId: string }): Promise<string> {
  const db = shopDb();
  if (order.stripeCheckoutSessionId) {
    const existing = await stripe().checkout.sessions.retrieve(order.stripeCheckoutSessionId);
    if (existing.status === "open" && existing.url && existing.amount_total === order.totalCents) return existing.url;
    if (existing.status === "complete") throw new ShopError("CONFLICT", "This order is already paid. Your licence will follow by email.");
  }
  const items = await db.orderItem.findMany({ where: { orderId: order.id }, orderBy: { position: "asc" } });
  if (items.reduce((s, i) => s + i.chargedCents, 0) !== order.totalCents) throw new ShopError("INVALID_STATE", "Order lines do not add up");
  const lang = /^[a-z]{2}$/.test(opts.lang) ? opts.lang : "en";
  const base = shopConfig.appBaseUrl;
  const number = formatOrderNumber(order.number);
  const metadata = { shop: "dmi", kind: "player-features", orderId: order.id, orderNumber: number, customerId: customer.id, playerId: opts.playerId };
  let session;
  try {
    session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        customer: await ensureStripeCustomer(customer),
        client_reference_id: order.id,
        line_items: items.map((i) => ({
          quantity: 1,
          price_data: { currency: order.currency.toLowerCase(), unit_amount: i.chargedCents, product_data: { name: i.titleSnapshot.slice(0, 250) } },
        })),
        payment_intent_data: { description: `Decap order ${number}`, metadata },
        metadata,
        success_url: `${base}/${lang}/shop/player-builder/thanks?order=${order.id}`,
        cancel_url: `${base}/${lang}/shop/player-builder?player=${opts.playerId}`,
      },
      { idempotencyKey: `dmi-order-${order.id}-checkout-${order.stripeCheckoutSessionId ?? "initial"}` },
    );
  } catch (e) {
    throw new ShopError("PAYMENT_PROVIDER_ERROR", "Payment could not be started. Please try again.", { provider: e instanceof Error ? e.name : "unknown" });
  }
  if (!session.url) throw new ShopError("PAYMENT_PROVIDER_ERROR", "Payment provider returned no checkout page");
  await db.order.update({ where: { id: order.id }, data: { stripeCheckoutSessionId: session.id } });
  return session.url;
}

/** Order + Checkout page in one step (the order route). */
export async function startPlayerFeatureCheckout(customer: Customer, input: { playerId: string; features: string[]; lang: string }) {
  const { order, quote, staleSessionIds } = await createPlayerFeatureOrder(customer, input);
  // Best effort: close superseded Checkout pages so they cannot be paid any more.
  await Promise.all(staleSessionIds.map((id) => stripe().checkout.sessions.expire(id).catch(() => undefined)));
  const url = await checkoutUrlForPlayerOrder(customer, order, { lang: input.lang, playerId: input.playerId });
  return { orderId: order.id, orderNumber: formatOrderNumber(order.number), totalCents: quote.totalCents, currency: quote.currency, url };
}

/** The "thank you" page: the order of this customer, healed from Stripe if the webhook is late. */
export async function playerFeatureOrderStatus(customerId: string, orderId: string) {
  const db = shopDb();
  const find = () => db.order.findFirst({
    where: { id: orderId, customerId, items: { some: { itemType: "PLAYER_FEATURES" } } },
    select: {
      id: true, number: true, status: true, totalCents: true, currency: true, paidAt: true,
      items: { orderBy: { position: "asc" }, select: { titleSnapshot: true, chargedCents: true, playerFeatures: true, targetPlayerId: true, targetPlayerNameSnapshot: true } },
    },
  });
  let order = await find();
  if (!order) throw notFound("Order");
  if (order.status === "PENDING_PAYMENT") {
    await reconcileOrderPayment(order.id).catch(() => undefined);
    order = (await find()) ?? order;
  }
  return { ...order, orderNumber: formatOrderNumber(order.number) };
}

/** Paid builder lines for one player (admin licence page: what the customer bought, at what price). */
export async function playerFeaturePurchases(playerId: string) {
  const rows = await shopDb().orderItem.findMany({
    where: { itemType: "PLAYER_FEATURES", targetPlayerId: playerId, order: { status: { in: ["PAID", "FULFILLED", "PARTIALLY_REFUNDED", "REFUNDED"] } } },
    orderBy: [{ order: { createdAt: "desc" } }, { position: "asc" }],
    select: {
      id: true, titleSnapshot: true, playerFeatures: true, chargedCents: true, refundedCents: true,
      order: { select: { id: true, number: true, status: true, currency: true, paidAt: true, createdAt: true } },
    },
  });
  return rows.map((r) => ({ ...r, orderNumber: formatOrderNumber(r.order.number) }));
}
