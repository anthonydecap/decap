import { NextResponse } from "next/server";
import { requireCheckoutReadyCustomer } from "@/modules/shop/auth/session";
import { assertSameOrigin, parseJson, route } from "@/modules/shop/http";
import { playerBuilderOrderSchema } from "@/modules/shop/schemas";
import { startPlayerFeatureCheckout } from "@/modules/shop/services/player-builder";
import { rateLimit, RATE_LIMITS } from "@/modules/shop/services/rate-limit";

export const dynamic = "force-dynamic";

/**
 * "Build your DecapPlayer": signed in (Auth0) + checkout-ready + one of the customer's own
 * registered players. The body carries only option IDs; the price is recomputed on the server
 * from domain/player-options.ts (unknown IDs are rejected). Returns the Stripe Checkout URL.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const customer = await requireCheckoutReadyCustomer();
  const { limit, windowSeconds } = RATE_LIMITS.checkoutPrepare;
  await rateLimit(`player-builder:${customer.id}`, limit, windowSeconds);
  const body = await parseJson(req, playerBuilderOrderSchema);
  const started = await startPlayerFeatureCheckout(customer, { playerId: body.playerId, features: body.features, lang: body.lang ?? "en" });
  return NextResponse.json(started);
});
