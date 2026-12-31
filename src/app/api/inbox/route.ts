import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

function inbox(request: Request) {
  const directory = process.env.V172_PREVIEW_DIR;
  const url = new URL(request.url);
  if (!directory || process.env.VERCEL || process.env.NODE_ENV !== "development" ||
      !/^127\.0\.0\.1(:[0-9]+)?$/.test(request.headers.get("host") ?? "")) return null;
  return join(directory, "inbox");
}

export async function GET(request: Request) {
  const dir = inbox(request);
  if (!dir) return new Response(null, { status: 403 });
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const files = (await readdir(dir)).filter(name => name.endsWith(".json"));
  const entries = await Promise.all(files.map(async name =>
    JSON.parse(await readFile(join(dir, name), "utf8"))
  ));
  entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return Response.json({ entries, next: null, emailConfigured: false },
    { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const dir = inbox(request);
  if (!dir || request.headers.get("origin") !== "http://" + request.headers.get("host") ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 403 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!size || size > 16000) return new Response(null, { status: 413 });
  const data = await request.json().catch(() => null);
  if (!data || typeof data.id !== "string" || !/^[\da-f-]{36}$/i.test(data.id) ||
      !["request", "feedback", "test"].includes(data.kind) ||
      typeof data.body !== "string" || !data.body.trim() || data.body.length > 10000 ||
      typeof data.subject !== "string" || data.subject.length > 180 ||
      typeof data.email !== "string" && data.email != null) {
    return Response.json({ error: "Thông tin không hợp lệ." }, { status: 400 });
  }
  const { id, kind, subject, body, email = "" } = data;
  const item = { id, kind, subject, body, email, createdAt: new Date().toISOString(), emailStatus: "not_configured" };
  await mkdir(dir, { recursive: true, mode: 0o700 });
  try {
    await writeFile(join(dir, id + ".json"), JSON.stringify(item), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return Response.json({ id, received: true, emailStatus: item.emailStatus }, { status: 201 });
}
