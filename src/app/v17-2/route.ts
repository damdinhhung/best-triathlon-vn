import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The review dataset includes unpublished records. Keep it outside public/.
export async function GET() {
  const directory = process.env.V172_PREVIEW_DIR;
  if (!directory || process.env.VERCEL || process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  const html = await readFile(join(directory, "final.html"), "utf8");
  const qr = await readFile(join(directory, "v15-work/v152/mobile-site/worker/assets/donate-vietqr.webp"));
  return new Response(html.replaceAll('"donate-vietqr.webp"', `"data:image/webp;base64,${qr.toString("base64")}"`), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
