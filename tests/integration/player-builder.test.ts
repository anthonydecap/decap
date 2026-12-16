import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as builderPOST } from "@/app/api/shop/player-builder/order/route";
import { GET as downloadGET } from "@/app/api/shop/software/[slug]/download/route";
import { POST as webhookPOST } from "@/app/api/stripe/webhook/route";
import { shopDb } from "@/modules/shop/db";
import { PLAYER_BASE, PLAYER_OPTIONS } from "@/modules/shop/domain/player-options";
import { setSignerKeysForTests } from "@/modules/shop/services/decap-license-file";
import { formatCustomerNumber, playerIdFromPublicKey } from "@/modules/shop/services/decap-request";
import { builderPlayersForCustomer } from "@/modules/shop/services/player-builder";
import {
  decaplicCommand, getPlayerLicenseOrder, playerOwnedFeatures, updateLicenseOrderSettings, uploadIssuedLicense,
} from "@/modules/shop/services/player-licenses";
import { registerPlayerFromRequest } from "@/modules/shop/services/players";
import { finalizeRelease, presignRelease, releaseAction, startPublicDownload } from "@/modules/shop/services/software";
import type { MemoryStorageService } from "@/modules/shop/storage/memory";
import { fakeStripe, makeCustomer, makeStaff, resetDb, signInAs, succeededEvent, useMemoryStorage } from "../helpers/fixtures";
import { makeTestSigner } from "../helpers/licence";

let storage: MemoryStorageService;
let stripeFake: ReturnType<typeof fakeStripe>;
const ctx = <P,>(p: P) => ({ params: Promise.resolve(p) });
const price = (id: string) => (id === "base" ? PLAYER_BASE.priceCents : PLAYER_OPTIONS.find((o) => o.id === id)!.priceCents);
const PE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 3, 0, 0, 0, 4, 0, 0, 0]);
const stripeLib = new Stripe("sk_test_dummy_for_tests");

function signedWebhook(body: object) {
  const payload = JSON.stringify(body);
  const header = stripeLib.webhooks.generateTestHeaderString({ payload, secret: "whsec_test_secret" });
  return new Request("http://localhost:3000/api/stripe/webhook", { method: "POST", headers: { "stripe-signature": header, "content-type": "application/json" }, body: payload });
}
const orderReq = (body: unknown) => new Request("http://localhost:3000/api/shop/player-builder/order", { method: "POST", body: JSON.stringify(body) });

beforeEach(async () => {
  await resetDb();
  storage = useMemoryStorage();
  stripeFake = fakeStripe();
  signInAs(null);
});
afterEach(() => setSignerKeysForTests(null));

/** A product with a published, current STABLE installer. */
async function makeInstallerProduct(opts: { slug: string; publicDownload: boolean; filename?: string; status?: "ACTIVE" | "DRAFT" }) {
  const { staff } = await makeStaff("CATALOG_MANAGER");
  const s = { staffId: staff.id };
  const product = await shopDb().softwareProduct.create({
    data: { slug: opts.slug, name: opts.slug, status: "DRAFT", publicDownload: opts.publicDownload, defaultLicensePriceCents: null },
  });
  const { releaseId } = await presignRelease(s, product.id, {
    version: "1.0.0", platform: "WINDOWS", architecture: "X64", releaseChannel: "STABLE",
    filename: opts.filename ?? "Setup.exe", bytes: PE.length, releaseNotes: null, minimumOsVersion: null,
  });
  const rel = await shopDb().softwareRelease.findUniqueOrThrow({ where: { id: releaseId } });
  await storage.write({ store: "SOFTWARE", key: rel.storageKey }, PE, "application/octet-stream");
  await finalizeRelease(s, releaseId);
  await releaseAction(s, releaseId, "publish");
  await releaseAction(s, releaseId, "mark_current");
  await shopDb().softwareProduct.update({ where: { id: product.id }, data: { status: opts.status ?? "ACTIVE" } });
  return { product, releaseId };
}

describe("Free DecapPlayer: public download without an account", () => {
  it("serves a product flagged public to a signed-out visitor, counted without a customer", async () => {
    const { releaseId } = await makeInstallerProduct({ slug: "decapplayer-free", publicDownload: true, filename: "DecapPlayer-Free-Setup.exe" });
    const res = await downloadGET(new Request("http://localhost:3000/api/shop/software/decapplayer-free/download?lang=en&source=page"), ctx({ slug: "decapplayer-free" }));
    expect(res.status).toBe(302);
    const loc = res.headers.get("location")!;
    expect(loc).not.toContain("/auth/login");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const rows = await shopDb().softwareDownload.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ customerId: null, softwareReleaseId: releaseId, source: "PUBLIC_PAGE" });
  });

  it("keeps every other product behind sign-in (no session = login, nothing counted)", async () => {
    await makeInstallerProduct({ slug: "decapplayer-free", publicDownload: true });
    await makeInstallerProduct({ slug: "decapplayer-pro", publicDownload: false });
    const res = await downloadGET(new Request("http://localhost:3000/api/shop/software/decapplayer-pro/download?lang=en"), ctx({ slug: "decapplayer-pro" }));
    expect(res.status).toBe(302);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/auth/login");
    expect(await shopDb().softwareDownload.count()).toBe(0);
    await expect(startPublicDownload("decapplayer-pro")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("a public flag on a product that is not live does not open it", async () => {
    await makeInstallerProduct({ slug: "hidden-free", publicDownload: true, status: "DRAFT" });
    const res = await downloadGET(new Request("http://localhost:3000/api/shop/software/hidden-free/download?lang=en"), ctx({ slug: "hidden-free" }));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/auth/login");
    await expect(startPublicDownload("hidden-free")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await shopDb().softwareDownload.count()).toBe(0);
  });
});

/** A signed-in, checkout-ready customer with one licence v1 player (registered by .decapreq). */
async function buyerWithPlayer() {
  const me = await makeCustomer();
  const publicKey = randomBytes(32).toString("hex");
  const playerKey = { id: playerIdFromPublicKey(publicKey), publicKey };
  const { player } = await registerPlayerFromRequest({
    customerId: me.customer.id,
    requestText: JSON.stringify({ format: "decap-request", formatVersion: 1, player: playerKey, app: "DecapPlayer", created: "2026-12-16" }),
    friendlyName: "Living room",
  });
  signInAs(me.session);
  return { ...me, player, playerKey };
}

/** Pays the order's Checkout session; the real webhook route fulfils it. */
async function payOrder(orderId: string) {
  const order = await shopDb().order.findUniqueOrThrow({ where: { id: orderId } });
  const pi = stripeFake.payCheckout(order.stripeCheckoutSessionId!);
  const res = await webhookPOST(signedWebhook(succeededEvent(pi)));
  expect(res.status).toBe(200);
}

describe("Build your DecapPlayer: order, payment and licence queue", () => {
  it("recomputes the price on the server, pays through Stripe Checkout and puts the features in the licence order", async () => {
    const { customer, player } = await buyerWithPlayer();
    // The browser may send anything extra; only option IDs count.
    const res = await builderPOST(orderReq({ playerId: player.id, features: ["remote", "midiout"], totalCents: 1, lang: "en" }), ctx({}));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { orderId: string; url: string; totalCents: number };
    const expected = price("base") + price("midiout") + price("remote");
    expect(body.totalCents).toBe(expected);
    expect(body.url).toMatch(/^https:\/\/checkout\.stripe\.test\//);

    const order = await shopDb().order.findUniqueOrThrow({ where: { id: body.orderId }, include: { items: { orderBy: { position: "asc" } } } });
    expect(order).toMatchObject({ status: "PENDING_PAYMENT", totalCents: expected, customerId: customer.id });
    expect(order.items.map((i) => [i.itemType, i.playerFeatures, i.chargedCents, i.targetPlayerId])).toEqual([
      ["PLAYER_FEATURES", ["base"], price("base"), player.id],
      ["PLAYER_FEATURES", ["midiout"], price("midiout"), player.id],
      ["PLAYER_FEATURES", ["remote"], price("remote"), player.id],
    ]);
    const create = stripeFake.calls.find((c) => c.method === "checkout.sessions.create")!;
    const params = create.args[0] as { payment_intent_data: { metadata: Record<string, string> }; line_items: { price_data: { unit_amount: number } }[] };
    expect(params.payment_intent_data.metadata.orderId).toBe(order.id);
    expect(params.line_items.reduce((s, l) => s + l.price_data.unit_amount, 0)).toBe(expected);

    // Not paid yet: nothing owned.
    expect(await playerOwnedFeatures(player.id)).toEqual([]);

    await payOrder(order.id);
    expect((await shopDb().order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("FULFILLED");
    const waiting = await shopDb().playerLicenseOrder.findFirstOrThrow({ where: { playerId: player.id, status: "WAITING" } });
    expect(waiting.features).toEqual(["midiout", "remote"]);
    const cmd = decaplicCommand(await getPlayerLicenseOrder(waiting.id));
    expect(cmd).toContain("--features midiout,remote");
    expect(cmd).not.toContain("base");
  });

  it("rejects unknown feature IDs and creates no order", async () => {
    const { player } = await buyerWithPlayer();
    const res = await builderPOST(orderReq({ playerId: player.id, features: ["midiout", "everything-free"] }), ctx({}));
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("VALIDATION_FAILED");
    expect(await shopDb().order.count()).toBe(0);
    expect(stripeFake.calls.some((c) => c.method === "checkout.sessions.create")).toBe(false);
  });

  it("needs a sign-in and the customer's own registered player", async () => {
    const { player } = await buyerWithPlayer();
    signInAs(null);
    expect((await builderPOST(orderReq({ playerId: player.id, features: ["midiout"] }), ctx({}))).status).toBe(401);
    const other = await makeCustomer();
    signInAs(other.session);
    const res = await builderPOST(orderReq({ playerId: player.id, features: ["midiout"] }), ctx({}));
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("PLAYER_REQUIRED");
    expect(await shopDb().order.count()).toBe(0);
  });

  it("an upgrade charges only the new options and keeps the owned ones in the next licence", async () => {
    const { customer, player, playerKey } = await buyerWithPlayer();
    const first = (await (await builderPOST(orderReq({ playerId: player.id, features: ["midiout", "remote"] }), ctx({}))).json()) as { orderId: string };
    await payOrder(first.orderId);

    // Tony issues the licence offline and uploads it.
    const signer = makeTestSigner();
    const { staff } = await makeStaff("ADMIN");
    const waiting = await shopDb().playerLicenseOrder.findFirstOrThrow({ where: { playerId: player.id, status: "WAITING" } });
    await uploadIssuedLicense({
      staffId: staff.id, orderId: waiting.id,
      fileText: signer.signLicence({ playerId: playerKey.id, publicKey: playerKey.publicKey, customer: formatCustomerNumber(customer.customerNumber) }),
    });
    const done = await shopDb().playerLicenseOrder.findUniqueOrThrow({ where: { id: waiting.id } });
    expect(done).toMatchObject({ status: "DONE", features: ["midiout", "remote"] });

    // The configurator shows base + midiout + remote as owned.
    const [view] = await builderPlayersForCustomer(customer.id);
    expect([...view!.owned].sort()).toEqual(["base", "midiout", "remote"]);

    const res = await builderPOST(orderReq({ playerId: player.id, features: ["midiout", "remote", "vst"] }), ctx({}));
    const second = (await res.json()) as { orderId: string; totalCents: number };
    expect(second.totalCents).toBe(price("vst"));
    const items = await shopDb().orderItem.findMany({ where: { orderId: second.orderId } });
    expect(items.map((i) => i.playerFeatures)).toEqual([["vst"]]);

    // Nothing new chosen: refused, not charged 0.
    const none = await builderPOST(orderReq({ playerId: player.id, features: ["midiout"] }), ctx({}));
    expect(((await none.json()) as { error: { code: string } }).error.code).toBe("ALREADY_OWNED");

    await payOrder(second.orderId);
    const next = await shopDb().playerLicenseOrder.findFirstOrThrow({ where: { playerId: player.id, status: "WAITING" } });
    expect(next).toMatchObject({ reason: "New options for the player", features: ["midiout", "remote", "vst"] });
    expect(decaplicCommand(await getPlayerLicenseOrder(next.id))).toContain("--features midiout,remote,vst");

    // Staff can add a feature by hand but never take a paid one away.
    await updateLicenseOrderSettings({ staffId: staff.id, orderId: next.id, edition: "standard", midiOut: true, validUntil: null, dmiUserId: null, features: ["midiout", "remote", "vst", "editor"] });
    expect((await shopDb().playerLicenseOrder.findUniqueOrThrow({ where: { id: next.id } })).features).toEqual(["midiout", "remote", "vst", "editor"]);
    await expect(updateLicenseOrderSettings({ staffId: staff.id, orderId: next.id, edition: "standard", midiOut: true, validUntil: null, dmiUserId: null, features: ["midiout"] }))
      .rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("a player with an earlier licence owns the base (existing customers do not pay it again)", async () => {
    const { player } = await buyerWithPlayer();
    const waiting = await shopDb().playerLicenseOrder.findFirstOrThrow({ where: { playerId: player.id } });
    await shopDb().playerLicenseOrder.update({
      where: { id: waiting.id },
      data: { status: "DONE", licenseId: "legacy-1", fileSha256: "0".repeat(64), storageKey: "x", processedAt: new Date() },
    });
    const res = await builderPOST(orderReq({ playerId: player.id, features: ["midiout"] }), ctx({}));
    expect(((await res.json()) as { totalCents: number }).totalCents).toBe(price("midiout"));
  });

  it("the same choice reuses the open order; a new choice cancels the old one", async () => {
    const { player } = await buyerWithPlayer();
    const a = (await (await builderPOST(orderReq({ playerId: player.id, features: ["midiout"] }), ctx({}))).json()) as { orderId: string };
    const b = (await (await builderPOST(orderReq({ playerId: player.id, features: ["midiout"] }), ctx({}))).json()) as { orderId: string };
    expect(b.orderId).toBe(a.orderId);
    const c = (await (await builderPOST(orderReq({ playerId: player.id, features: ["midiout", "vst"] }), ctx({}))).json()) as { orderId: string };
    expect(c.orderId).not.toBe(a.orderId);
    expect((await shopDb().order.findUniqueOrThrow({ where: { id: a.orderId } })).status).toBe("CANCELED");
    expect(stripeFake.calls.some((x) => x.method === "checkout.sessions.expire")).toBe(true);
  });
});
