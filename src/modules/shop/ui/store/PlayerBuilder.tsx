"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";
import {
  PLAYER_BASE, PLAYER_EDITIONS, PlayerOptionsError, quotePlayerOptions, sortedPlayerOptions,
} from "@/modules/shop/domain/player-options";
import { ApiError, apiFetch, errorMessage } from "../api";
import { formatMoney } from "../format";
import { optionLabel, playerBuilderCopy } from "./copy-player-builder";

export type BuilderPlayer = { id: string; name: string; maskedRegistration: string; owned: string[] };

const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50";
const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-full border border-neutral-300 px-4 py-1.5 text-sm font-semibold text-neutral-950 transition hover:border-neutral-950";

/**
 * The configurator. Prices on screen come from domain/player-options.ts (the same file the
 * server uses); the order request only carries option IDs and the server recomputes the total.
 */
export function PlayerBuilder({
  lang, signedIn, players, initialPlayerId, loginHref, registerHref, onboardingHref,
}: {
  lang: string;
  signedIn: boolean;
  players: BuilderPlayer[];
  initialPlayerId: string | null;
  loginHref: string;
  registerHref: string;
  onboardingHref: string;
}) {
  const t = playerBuilderCopy(lang);
  const options = useMemo(() => sortedPlayerOptions(), []);
  const [playerId, setPlayerId] = useState<string | null>(
    players.find((p) => p.id === initialPlayerId)?.id ?? players[0]?.id ?? null,
  );
  const owned = useMemo(() => players.find((p) => p.id === playerId)?.owned ?? [], [players, playerId]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; code?: string } | null>(null);

  const quote = useMemo(() => {
    try {
      return quotePlayerOptions({ selected: chosen, owned });
    } catch (e) {
      if (e instanceof PlayerOptionsError) return null;
      throw e;
    }
  }, [chosen, owned]);
  const money = (c: number) => formatMoney(c, "EUR", lang);
  const isOn = (id: string) => owned.includes(id) || chosen.includes(id);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  async function order() {
    if (!playerId || !quote) return;
    setBusy(true);
    setError(null);
    try {
      const r = await apiFetch<{ url: string }>("/api/shop/player-builder/order", { body: { playerId, features: chosen, lang } });
      window.location.assign(r.url);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      setError({
        code,
        text: code === "ONBOARDING_REQUIRED" ? t.onboarding : code === "EMAIL_NOT_VERIFIED" ? t.verifyEmail : code === "ALREADY_OWNED" ? t.nothingNew : errorMessage(e),
      });
      setBusy(false);
    }
  }

  const total = quote?.totalCents ?? 0;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="flex flex-col gap-8 lg:col-span-8">
        {signedIn && players.length > 1 && (
          <label className="flex flex-col gap-2 text-sm">
            <span className="font-semibold text-neutral-950">{t.choosePlayer}</span>
            <select
              className="rounded-xl border border-neutral-300 px-3 py-2"
              value={playerId ?? ""}
              onChange={(e) => { setPlayerId(e.target.value); setChosen([]); }}
            >
              {players.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.maskedRegistration})</option>)}
            </select>
          </label>
        )}

        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-500">{t.baseTitle}</h2>
          <div className="mt-3 flex items-start justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
            <p className="text-neutral-950">{optionLabel(lang, PLAYER_BASE.id, PLAYER_BASE.label)}</p>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-neutral-950">
              {owned.includes(PLAYER_BASE.id) ? t.owned : money(PLAYER_BASE.priceCents)}
            </p>
          </div>
        </section>

        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-500">{t.quickPicks}</h2>
            <p className="text-xs text-neutral-500">{t.quickPicksHelp}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {PLAYER_EDITIONS.map((ed) => (
              <button key={ed.id} type="button" className={btnSecondary} onClick={() => setChosen(ed.features.filter((f) => !owned.includes(f)))}>
                {ed.label}
              </button>
            ))}
            <button type="button" className={clsx(btnSecondary, "border-transparent text-neutral-600")} onClick={() => setChosen([])}>{t.clear}</button>
          </div>
        </section>

        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-500">{t.optionsTitle}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {options.map((o) => {
              const isOwned = owned.includes(o.id);
              return (
                <li key={o.id}>
                  <label
                    className={clsx(
                      "flex cursor-pointer items-start justify-between gap-4 rounded-2xl border p-4 transition",
                      isOn(o.id) ? "border-neutral-950 bg-white" : "border-neutral-200 bg-white hover:border-neutral-400",
                      isOwned && "cursor-default bg-neutral-50",
                    )}
                  >
                    <span className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 rounded border-neutral-400"
                        checked={isOn(o.id)}
                        disabled={isOwned}
                        onChange={() => toggle(o.id)}
                      />
                      <span className="text-neutral-950">{optionLabel(lang, o.id, o.label)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-neutral-950">
                      {isOwned ? t.owned : `+ ${money(o.priceCents)}`}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-neutral-500">{t.vatNote}</p>
        </section>
      </div>

      <aside className="lg:col-span-4">
        <div className="sticky top-20 flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
          {quote && (
            <ul className="flex flex-col gap-2 text-sm">
              {quote.lines.map((l) => (
                <li key={l.id} className="flex justify-between gap-3">
                  <span className={clsx("min-w-0", l.owned ? "text-neutral-500" : "text-neutral-950")}>
                    {l.id === PLAYER_BASE.id ? "DecapPlayer" : optionLabel(lang, l.id, l.label)}
                  </span>
                  <span className="shrink-0 tabular-nums">{l.owned ? t.owned : money(l.chargedCents)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-baseline justify-between border-t border-neutral-200 pt-4">
            <span className="font-semibold text-neutral-950">{signedIn && owned.length ? t.totalNew : t.total}</span>
            <span className="font-display text-2xl font-bold tabular-nums text-neutral-950">{money(total)}</span>
          </div>

          {!signedIn ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-neutral-950">{t.signInTitle}</p>
              <p className="text-sm text-neutral-600">{t.signInBody}</p>
              <a href={loginHref} className={btnPrimary}>{t.signIn}</a>
            </div>
          ) : players.length === 0 ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-neutral-950">{t.noPlayersTitle}</p>
              <p className="text-sm text-neutral-600">{t.noPlayersBody}</p>
              <a href={registerHref} className={btnPrimary}>{t.registerPlayer}</a>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {players.length === 1 && (
                <p className="text-sm text-neutral-600">{t.forPlayer}: <span className="font-semibold text-neutral-950">{players[0]!.name}</span></p>
              )}
              <button type="button" className={btnPrimary} disabled={busy || !quote || total <= 0} onClick={order}>
                {busy ? t.ordering : t.order}
              </button>
              {total <= 0 && <p className="text-xs text-neutral-500">{t.nothingNew}</p>}
              <p className="text-xs text-neutral-500">{t.afterPayment}</p>
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
              {error.text}
              {error.code === "ONBOARDING_REQUIRED" && (
                <a href={onboardingHref} className="mt-1 block font-semibold underline">{t.completeAccount}</a>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
