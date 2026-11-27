import { showState } from "@/lib/showState";
import { readCatalog } from "@/lib/tarot/catalog";
import { backfillTarotReadings, readTarotReadings, tarotReadingSaveError } from "@/lib/tarot/reading-memory";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    let saveError = null;
    try { backfillTarotReadings(showState.privateSnapshot(), await readCatalog()); }
    catch { saveError = "TAROT_MEMORY_SAVE_FAILED"; }
    return Response.json({ readings: readTarotReadings(), saveError: saveError || tarotReadingSaveError() }, { headers });
  } catch {
    return Response.json({ error: "TAROT_MEMORY_LOAD_FAILED" }, { status: 503, headers });
  }
}
