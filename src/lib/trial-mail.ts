import "server-only";
import { absoluteUrl } from "@/lib/site-url";
import { TRIAL_FILE_NAME, TRIAL_LINK_DAYS } from "@/lib/trial";

/**
 * The trial mail (download link + install steps) and the Resend lead list.
 * Every text is fixed here on the server: nothing from the request ends up in the mail except the
 * visitor's first name, which is escaped. So the form cannot be used to send other content.
 *
 * Env: RESEND_API_KEY; TRIAL_EMAIL_FROM (falls back to CONTACT_EMAIL_FROM); TRIAL_REPLY_TO
 * (falls back to the first CONTACT_TO_DECAP address); RESEND_TRIAL_SEGMENT_ID (optional: the
 * Resend segment "Trial downloads"). Without a key the mail is only logged (development).
 */

const PRODUCT = "Virtual Orchestrion";

type Lang = "en" | "fr" | "nl" | "de";

const COPY: Record<Lang, {
  subject: string;
  preheader: string;
  hello: (name: string) => string;
  intro: string;
  button: string;
  validity: string;
  stepsTitle: string;
  steps: string[];
  smartscreen: string;
  questions: string;
  why: string;
}> = {
  en: {
    subject: `Your ${PRODUCT} demo`,
    preheader: "Your download link and how to install it.",
    hello: (n) => (n ? `Hello ${n},` : "Hello,"),
    intro: `Thank you for trying ${PRODUCT}. Download the installer with the button below.`,
    button: "Download for Windows",
    validity: `The link works for ${TRIAL_LINK_DAYS} days. The file is about 300 MB.`,
    stepsTitle: "How to install",
    steps: [
      `Click the button and save ${TRIAL_FILE_NAME}.`,
      "Open the file from your Downloads folder.",
      "Follow the steps of the installer.",
    ],
    smartscreen:
      "Does Windows show “Windows protected your PC”? Click “More info” and then “Run anyway”. Windows shows this for new software it does not know yet.",
    questions: "Questions? Simply reply to this email.",
    why: "You receive this email because this address was used to request the demo on decap.be.",
  },
  fr: {
    subject: `Votre démo de ${PRODUCT}`,
    preheader: "Votre lien de téléchargement et l’installation.",
    hello: (n) => (n ? `Bonjour ${n},` : "Bonjour,"),
    intro: `Merci d’essayer ${PRODUCT}. Téléchargez le programme d’installation avec le bouton ci-dessous.`,
    button: "Télécharger pour Windows",
    validity: `Le lien est valable ${TRIAL_LINK_DAYS} jours. Le fichier fait environ 300 Mo.`,
    stepsTitle: "Installation",
    steps: [
      `Cliquez sur le bouton et enregistrez ${TRIAL_FILE_NAME}.`,
      "Ouvrez le fichier depuis votre dossier Téléchargements.",
      "Suivez les étapes du programme d’installation.",
    ],
    smartscreen:
      "Windows affiche « Windows a protégé votre ordinateur » ? Cliquez sur « Informations complémentaires », puis sur « Exécuter quand même ». Windows affiche ce message pour un nouveau logiciel qu’il ne connaît pas encore.",
    questions: "Des questions ? Répondez simplement à cet e-mail.",
    why: "Vous recevez cet e-mail parce que cette adresse a été utilisée pour demander la démo sur decap.be.",
  },
  nl: {
    subject: `Uw demo van ${PRODUCT}`,
    preheader: "Uw downloadlink en hoe u installeert.",
    hello: (n) => (n ? `Hallo ${n},` : "Hallo,"),
    intro: `Bedankt om ${PRODUCT} te proberen. Download het installatieprogramma met de knop hieronder.`,
    button: "Downloaden voor Windows",
    validity: `De link werkt ${TRIAL_LINK_DAYS} dagen. Het bestand is ongeveer 300 MB.`,
    stepsTitle: "Installeren",
    steps: [
      `Klik op de knop en bewaar ${TRIAL_FILE_NAME}.`,
      "Open het bestand vanuit uw map Downloads.",
      "Volg de stappen van het installatieprogramma.",
    ],
    smartscreen:
      "Toont Windows „Uw pc is beveiligd door Windows”? Klik op „Meer informatie” en daarna op „Toch uitvoeren”. Windows toont dit bij nieuwe software die het nog niet kent.",
    questions: "Vragen? Antwoord gewoon op deze e-mail.",
    why: "U krijgt deze e-mail omdat dit adres gebruikt werd om de demo aan te vragen op decap.be.",
  },
  de: {
    subject: `Ihre Demo von ${PRODUCT}`,
    preheader: "Ihr Download-Link und die Installation.",
    hello: (n) => (n ? `Hallo ${n},` : "Hallo,"),
    intro: `Danke, dass Sie ${PRODUCT} ausprobieren. Laden Sie das Installationsprogramm mit der Schaltfläche unten herunter.`,
    button: "Für Windows herunterladen",
    validity: `Der Link ist ${TRIAL_LINK_DAYS} Tage gültig. Die Datei ist etwa 300 MB groß.`,
    stepsTitle: "Installation",
    steps: [
      `Klicken Sie auf die Schaltfläche und speichern Sie ${TRIAL_FILE_NAME}.`,
      "Öffnen Sie die Datei in Ihrem Download-Ordner.",
      "Folgen Sie den Schritten des Installationsprogramms.",
    ],
    smartscreen:
      "Zeigt Windows „Der Computer wurde durch Windows geschützt“? Klicken Sie auf „Weitere Informationen“ und dann auf „Trotzdem ausführen“. Windows zeigt dies bei neuer Software, die es noch nicht kennt.",
    questions: "Fragen? Antworten Sie einfach auf diese E-Mail.",
    why: "Sie erhalten diese E-Mail, weil diese Adresse auf decap.be für die Demo verwendet wurde.",
  },
};

function lang(l: string): Lang {
  return l === "fr" || l === "nl" || l === "de" ? l : "en";
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Table layout and inline styles: what mail clients (Outlook included) render reliably. */
export function trialMail(l: string, firstName: string, downloadUrl: string) {
  const c = COPY[lang(l)];
  const name = firstName.trim().slice(0, 60);
  const logo = absoluteUrl("/decap-mark.png");
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

  const steps = c.steps
    .map(
      (s, i) => `<tr>
  <td valign="top" style="width:28px;padding:0 0 12px 0;font:600 15px/24px ${font};color:#71717a;">${i + 1}</td>
  <td valign="top" style="padding:0 0 12px 0;font:400 15px/24px ${font};color:#27272a;">${esc(s)}</td>
</tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="${lang(l)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(c.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;">
<tr><td align="center" style="padding:40px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
    <tr><td style="padding:0 0 24px 4px;">
      <img src="${logo}" width="36" height="36" alt="Decap" style="display:block;border:0;">
    </td></tr>
    <tr><td style="background:#ffffff;border-radius:16px;padding:40px 36px;">
      <p style="margin:0 0 8px 0;font:600 13px/20px ${font};letter-spacing:.08em;text-transform:uppercase;color:#71717a;">${PRODUCT}</p>
      <h1 style="margin:0 0 24px 0;font:600 26px/32px ${font};color:#18181b;">${esc(c.hello(name))}</h1>
      <p style="margin:0 0 28px 0;font:400 16px/26px ${font};color:#27272a;">${esc(c.intro)}</p>
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="border-radius:999px;background:#18181b;">
          <a href="${esc(downloadUrl)}" style="display:inline-block;padding:15px 30px;font:600 16px/20px ${font};color:#ffffff;text-decoration:none;border-radius:999px;">${esc(c.button)}</a>
        </td>
      </tr></table>
      <p style="margin:16px 0 0 0;font:400 14px/22px ${font};color:#71717a;">${esc(c.validity)}</p>

      <h2 style="margin:40px 0 16px 0;padding-top:32px;border-top:1px solid #e4e4e7;font:600 18px/24px ${font};color:#18181b;">${esc(c.stepsTitle)}</h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${steps}</table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;"><tr>
        <td style="background:#f4f4f5;border-radius:12px;padding:16px 18px;font:400 14px/22px ${font};color:#3f3f46;">${esc(c.smartscreen)}</td>
      </tr></table>

      <p style="margin:32px 0 0 0;font:400 15px/24px ${font};color:#27272a;">${esc(c.questions)}</p>
    </td></tr>
    <tr><td style="padding:24px 4px 0 4px;font:400 12px/18px ${font};color:#71717a;">
      ${esc(c.why)}<br>Decap, Herentals, Belgium
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    c.hello(name),
    "",
    c.intro,
    "",
    `${c.button}: ${downloadUrl}`,
    c.validity,
    "",
    c.stepsTitle,
    ...c.steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    c.smartscreen,
    "",
    c.questions,
    "",
    "--",
    c.why,
    "Decap, Herentals, Belgium",
  ].join("\n");

  return { subject: c.subject, html, text };
}

const RESEND = "https://api.resend.com";

function resendKey(): string | null {
  return process.env.RESEND_API_KEY || null;
}

export async function sendTrialMail(to: string, l: string, firstName: string, downloadUrl: string): Promise<void> {
  const key = resendKey();
  const from = process.env.TRIAL_EMAIL_FROM || process.env.CONTACT_EMAIL_FROM;
  const replyTo = process.env.TRIAL_REPLY_TO || (process.env.CONTACT_TO_DECAP ?? "").split(",")[0]?.trim() || undefined;
  const mail = trialMail(l, firstName, downloadUrl);

  if (!key || !from) {
    if (process.env.NODE_ENV === "production") throw new Error("Trial mail is not configured");
    console.info(`[trial] mail "${mail.subject}" not sent (mail not configured). Link: ${downloadUrl}`);
    return;
  }
  const res = await fetch(`${RESEND}/emails`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [to], reply_to: replyTo, subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) throw new Error(`Email provider responded ${res.status}`);
}

/**
 * Adds the visitor to the Resend contacts (the lead list). Without news consent the contact is
 * stored as unsubscribed, so broadcasts never reach them. Failures are logged, never shown: the
 * download mail matters more than the list.
 */
export async function saveTrialLead(email: string, firstName: string, newsConsent: boolean): Promise<void> {
  const key = resendKey();
  if (!key) return;
  const segment = process.env.RESEND_TRIAL_SEGMENT_ID;
  const headers = { authorization: `Bearer ${key}`, "content-type": "application/json" };
  try {
    const res = await fetch(`${RESEND}/contacts`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email,
        first_name: firstName || undefined,
        unsubscribed: !newsConsent,
        segments: segment ? [{ id: segment }] : undefined,
      }),
    });
    if (res.ok) return;
    // Already a contact: only switch news on when they ticked the box now, never off.
    if (newsConsent) {
      await fetch(`${RESEND}/contacts/${encodeURIComponent(email)}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ unsubscribed: false }),
      });
    }
    if (segment) {
      await fetch(`${RESEND}/contacts/${encodeURIComponent(email)}/segments/${segment}`, { method: "POST", headers });
    }
  } catch (e) {
    console.error("[trial] lead not saved", e instanceof Error ? e.message.slice(0, 120) : "unknown");
  }
}
