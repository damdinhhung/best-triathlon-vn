import { timingSafeEqual } from 'node:crypto';
import { revalidatePath } from 'next/cache';

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  const headers = { 'Cache-Control': 'no-store' };
  if (!secret || secret.length < 32) {
    return new Response(null, { status: 503, headers });
  }
  const expected = Buffer.from('Bearer ' + secret);
  const provided = Buffer.from(request.headers.get('authorization') ?? '');
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return new Response(null, { status: 401, headers });
  }
  revalidatePath('/', 'layout');
  return Response.json({ revalidated: true }, { headers });
}
