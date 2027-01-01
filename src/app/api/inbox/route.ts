import { timingSafeEqual } from "node:crypto";
import { createServerClient } from "@/lib/supabase-server";

const table = "v172_inbox";
const headers = { "Cache-Control": "private, no-store" };
const unavailable = () => Response.json({ error: "Hộp thư chưa sẵn sàng." }, { status: 503, headers });

export async function GET(request: Request) {
  const password = process.env.V172_INBOX_PASSWORD;
  if (!password || password.length < 32 || process.env.V172_INBOX !== "1") return unavailable();
  const expected = Buffer.from("Basic " + Buffer.from("admin:" + password).toString("base64"));
  const auth = Buffer.from(request.headers.get("authorization") ?? "");
  if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
    return new Response(null, { status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="BestTriathlon"' } });
  }
  const cursor = new URL(request.url).searchParams.get("cursor");
  if (cursor && !/^\d{1,18}$/.test(cursor)) return new Response(null, { status: 400 });
  const query = createServerClient().from(table)
    .select("seq,id,kind,subject,body,email,createdAt:created_at")
    .order("seq", { ascending: false }).limit(31);
  if (cursor) query.lt("seq", cursor);
  const { data, error } = await query;
  if (error) return unavailable();
  const entries = data.slice(0, 30).map(item => ({ ...item, emailStatus: "not_configured" }));
  return Response.json({ entries, next: data.length > 30 ? data[29].seq : null, emailConfigured: false }, { headers });
}

export async function POST(request: Request) {
  if (process.env.V172_INBOX !== "1") return unavailable();
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return new Response(null, { status: 403 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!size || size > 16000) return new Response(null, { status: 413 });
  const data = await request.json().catch(() => null);
  if (!data || typeof data.id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id) ||
      !["request", "feedback"].includes(data.kind) ||
      typeof data.body !== "string" || !data.body.trim() || data.body.length > 10000 ||
      typeof data.subject !== "string" || !data.subject.trim() || data.subject.length > 180 ||
      typeof data.email !== "string" || data.email.length > 254) {
    return Response.json({ error: "Thông tin không hợp lệ." }, { status: 400 });
  }
  const { id, kind, subject, body, email } = data;
  const db = createServerClient();
  const { error } = await db.from(table).insert({ id, kind, subject, body, email });
  if (error) {
    if (error.code !== "23505") return unavailable();
    const { data: previous } = await db.from(table).select("kind,subject,body,email").eq("id", id).single();
    if (!previous || previous.kind !== kind || previous.subject !== subject ||
        previous.body !== body || previous.email !== email) return new Response(null, { status: 409 });
  }
  return Response.json({ id, received: true, emailStatus: "not_configured" }, { status: error ? 200 : 201, headers });
}
