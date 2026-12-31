import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getSiteData } from "./data";

export async function GET() {
  const [template, json] = await Promise.all([
    readFile(join(process.cwd(), "src/app/v17-2/site.html"), "utf8"),
    getSiteData(),
  ]);
  const html = template.replace("__EMAIL_MODE__", process.env.V172_INBOX === "1" ? "inbox" : "manual")
    .replace("__PUBLIC_RESULTS__", () => json);
  // Stream the long race history and certificate assets in bounded chunks.
  const bytes = new TextEncoder().encode(html);
  let offset = 0;
  const body = new ReadableStream({
    pull(controller) {
      const end = Math.min(offset + 65536, bytes.length);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
      if (offset === bytes.length) controller.close();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
  });
}
