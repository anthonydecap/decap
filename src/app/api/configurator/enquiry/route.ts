import { NextResponse } from "next/server";
import { z } from "zod";
import { sendEnquiry } from "@/lib/contact-mail";
import { ConfiguratorUnavailable, fetchEnquiry } from "@/modules/configurator/api";

/**
 * POST /api/configurator/enquiry: a customer asks for more information about a configuration. The configurator API stores the
 * request next to the organ file; the e-mail to Decap goes through the site's own enquiry mail (Resend), like the
 * contact forms. Honeypot field `website` must stay empty.
 */

const Body = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/i),
  name: z.string().trim().min(1).max(120),
  email: z.email().max(200),
  phone: z.string().trim().max(40).optional().default(""),
  message: z.string().trim().max(5000).optional().default(""),
  summary: z.string().trim().max(4000).optional().default(""),
  page: z.string().max(300).optional().default(""),
  website: z.string().max(0).optional(),
});

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the form fields." }, { status: 400 });
  const b = parsed.data;

  try {
    const stored = await fetchEnquiry({ id: b.id, customer: { name: b.name, email: b.email, phone: b.phone, message: b.message } });
    const text = [
      `Configurator enquiry ${stored.enquiryNr}`,
      "",
      `Name: ${b.name}`,
      `Email: ${b.email}`,
      b.phone ? `Phone: ${b.phone}` : null,
      "",
      b.summary,
      "",
      b.message,
      "",
      `Configuration id: ${b.id}`,
      b.page ? `Sent from: ${b.page}` : null,
    ]
      .filter((l): l is string => l !== null)
      .join("\n");
    await sendEnquiry({ to: "decap", subject: `Configurator enquiry ${stored.enquiryNr} from ${b.name}`, replyTo: b.email, text });
    return NextResponse.json({ ok: true, enquiryNr: stored.enquiryNr });
  } catch (err) {
    const status = err instanceof ConfiguratorUnavailable ? 503 : 502;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not send the request" }, { status });
  }
}
