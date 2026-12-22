import { cards } from "@/lib/aiub-card";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response(null, { status: 403 });
  const bucket = cards();
  const cutoff = Date.now() - 7 * 86400000;
  let removed = 0;
  for (let page = 0; page < 20; page++) {
    const { data, error } = await bucket.list("", {
      limit: 100,
      sortBy: { column: "created_at", order: "asc" },
    });
    if (error) return new Response(null, { status: 500 });
    const expired = data
      .filter((file) => file.created_at && Date.parse(file.created_at) < cutoff)
      .map((file) => file.name);
    if (!expired.length) break;
    if ((await bucket.remove(expired)).error) return new Response(null, { status: 500 });
    removed += expired.length;
    if (expired.length < 100) break;
  }
  return Response.json({ removed });
}
