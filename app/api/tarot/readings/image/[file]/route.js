import { readTarotReadingImage } from "@/lib/tarot/reading-memory";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request, { params }) {
  try {
    const { bytes, mime } = readTarotReadingImage((await params).file);
    return new Response(bytes, { headers: { "Content-Type": mime, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ error: "TAROT_MEMORY_IMAGE_MISSING" }, { status: 404 });
  }
}
