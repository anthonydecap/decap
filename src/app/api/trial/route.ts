import { NextResponse } from "next/server";
import { z } from "zod";
import { absoluteUrl } from "@/lib/site-url";
import { createTrialToken } from "@/lib/trial";
import { saveTrialLead, sendTrialMail } from "@/lib/trial-mail";

/**
 * POST /api/trial: the SiteTrial form. Mails a download link (valid 7 days) for the free version
 * of Virtual Orchestrion and stores the address as a Resend contact (unsubscribed unless the
 * visitor ticked the news box). Honeypot `website` must stay empty; per-IP and per-address limits.
 */

const Body = z.object({
  email: z.email().max(200),
  name: z.string().trim().max(60).optional().default(""),
  news: z.boolean().optional().default(false),
  lang: z.enum(["en", "fr", "nl", "de"]).optional().default("en"),
  website: z.string().max(0).optional(),
});

const WINDOW_MS = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

function limited(key: string, max: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > max;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(`ip:${ip}`, 5)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the form fields." }, { status: 400 });
  const b = parsed.data;
  const email = b.email.trim().toLowerCase();
  // Bots fill the honeypot: answer as if it worked, send nothing.
  if (b.website) return NextResponse.json({ ok: true });
  if (limited(`mail:${email}`, 3)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const link = absoluteUrl(`/api/trial/download?t=${createTrialToken(b.lang)}`);
  try {
    await sendTrialMail(email, b.lang, b.name, link);
  } catch (e) {
    console.error("[trial] send failed", e instanceof Error ? e.message.slice(0, 120) : "unknown");
    return NextResponse.json({ error: "The email could not be sent." }, { status: 502 });
  }
  await saveTrialLead(email, b.name, b.news);
  return NextResponse.json({ ok: true });
}
