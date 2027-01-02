import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getSiteData } from "./data";

// Reject common bulk clients before loading the complete results snapshot.
// User-agent filtering is advisory; it cannot protect public records by itself.
const bulkClient = /\b(?:GPTBot|ClaudeBot|CCBot|Bytespider|Amazonbot|Google-Extended|meta-externalagent|PetalBot|AhrefsBot|SemrushBot|MJ12bot|DotBot|Scrapy|python-requests|python-httpx|Go-http-client|wget|curl)\b/i;

export async function GET(request: Request) {
  const agent = request.headers.get("user-agent") ?? "";
  const crossSiteRead = request.headers.get("sec-fetch-site") === "cross-site" &&
    ["cors", "no-cors"].includes(request.headers.get("sec-fetch-mode") ?? "");
  if (bulkClient.test(agent) || crossSiteRead) {
    return new Response(null, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }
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
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
  });
}
