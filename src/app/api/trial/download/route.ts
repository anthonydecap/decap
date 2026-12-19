import { NextResponse } from "next/server";
import { absoluteUrl } from "@/lib/site-url";
import { trialBlobUrl, verifyTrialToken } from "@/lib/trial";

/**
 * GET /api/trial/download?t=<token>: the link in the trial mail. A valid token redirects to a
 * 15-minute URL of the installer in the private Blob store (the file never streams through this
 * function). An expired or broken link goes back to the software page, where the form shows a note.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const check = verifyTrialToken(new URL(req.url).searchParams.get("t"));
  if (!check.ok) {
    return NextResponse.redirect(absoluteUrl(`/${check.lang}/software?trial=${check.reason}#trial`), 303);
  }
  try {
    return NextResponse.redirect(await trialBlobUrl(), 302);
  } catch (e) {
    console.error("[trial] download failed", e instanceof Error ? e.message.slice(0, 120) : "unknown");
    return NextResponse.redirect(absoluteUrl(`/${check.lang}/software?trial=unavailable#trial`), 303);
  }
}
