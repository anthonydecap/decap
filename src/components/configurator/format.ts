/**
 * Numbers and prices with fixed separators per language, the same on the server and in every browser.
 *
 * Intl with a locale such as "en-BE" depends on the locale data of the runtime: Node wrote "€5,735", Safari "€ 5.735".
 * A price rendered on the server (the pipe configurator) then did not match the browser's, React threw a hydration
 * error and rebuilt the whole page in the browser: the page flashed white and glitched in Safari. These formatters do
 * not ask the runtime: the output only depends on the language.
 */

type Style = { group: string; decimal: string; money: (amount: string, symbol: string) => string };

const NBSP = " ";
const NNBSP = " "; // narrow no-break space: the French thousands separator

const STYLES: Record<string, Style> = {
  en: { group: ",", decimal: ".", money: (a, s) => `${s}${a}` },
  fr: { group: NNBSP, decimal: ",", money: (a, s) => `${a}${NBSP}${s}` },
  nl: { group: ".", decimal: ",", money: (a, s) => `${s}${NBSP}${a}` },
  de: { group: ".", decimal: ",", money: (a, s) => `${a}${NBSP}${s}` },
};

const SYMBOLS: Record<string, string> = { EUR: "€", USD: "$", GBP: "£" };

/** "en-BE", "fr-BE", "nl" -> its style (English when unknown). */
function styleOf(locale: string): Style {
  return STYLES[locale.slice(0, 2).toLowerCase()] ?? STYLES.en;
}

/** 1234.5 -> "1,234.50" (en), "1 234,50" (fr), "1.234,50" (nl, de). */
export function formatNumber(value: number, locale: string, decimals = 0): string {
  const s = styleOf(locale);
  const fixed = Math.abs(value).toFixed(decimals);
  const [int, frac] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, s.group);
  return `${value < 0 && Number(fixed) !== 0 ? "-" : ""}${grouped}${frac ? s.decimal + frac : ""}`;
}

/** 5735 EUR -> "€5,735" (en), "5 735 €" (fr), "€ 5.735" (nl), "5.735 €" (de); whole amounts. */
export function formatMoney(value: number, currency: string, locale: string): string {
  return styleOf(locale).money(formatNumber(Math.round(value), locale, 0), SYMBOLS[currency] ?? currency);
}
