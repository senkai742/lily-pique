import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { createClient } from "@/utils/supabase/server";
import { orderDatabase } from "@/lib/order-database";
import { deliverPush, validSubscription } from "@/lib/admin-alerts";
import { deviceCookie } from "@/lib/push-device";

async function staff() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !(await db.rpc("is_admin")).data) return null;
  return { db, user };
}
const fail = (status = 503) =>
  Response.json(
    {
      error:
        status === 403
          ? "Admin access required."
          : "Notifications unavailable. Check the migration and push keys.",
    },
    { status },
  );
export async function GET() {
  const auth = await staff();
  if (!auth) return fail(403);
  const { count, error } = await auth.db
    .from("admin_notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id)
    .is("read_at", null);
  if (error) return fail();
  return Response.json({ count }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(req: Request) {
  if (
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail(403);
  const auth = await staff();
  if (!auth) return fail(403);
  const input = await req.json().catch(() => null);
  const action = input?.action;
  const user_id = auth.user.id;
  if (action === "read" || action === "all") {
    let query = auth.db
      .from("admin_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user_id)
      .is("read_at", null);
    if (action === "read") query = query.eq("id", input.id);
    const { error } = await query;
    if (error) return fail();
    if (action === "read") {
      const { data } = await auth.db
        .from("admin_notifications")
        .select("kind,resource_id")
        .eq("id", input.id)
        .eq("user_id", user_id)
        .single();
      if (!data) return fail(404);
      return Response.json({
        href:
          "/admin/dashboard/" + (data.kind === "order" ? "orders" : "members") + "?focus=" + data.resource_id,
      });
    }
    return Response.json({ ok: true });
  }
  const db = orderDatabase(),
    jar = await cookies();
  const id = jar.get(deviceCookie)?.value;
  const sub = input?.subscription;
  if (action === "disable") {
    if (id) {
      const { error } = await db.from("admin_push_devices").delete().eq("id", id).eq("user_id", user_id);
      if (error) return fail();
      jar.delete(deviceCookie);
    }
    return Response.json({ ok: true });
  }
  if (!validSubscription(sub)) return fail(400);
  if (action === "enable") {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return fail();
    const next = randomUUID();
    const { error } = await db
      .from("admin_push_devices")
      .upsert(
        { id: next, user_id, endpoint: sub.endpoint, keys: { auth: sub.keys.auth, p256dh: sub.keys.p256dh } },
        { onConflict: "endpoint" },
      );
    if (error) return fail();
    if (id) await db.from("admin_push_devices").delete().eq("id", id);
    jar.set(deviceCookie, next, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 31536000,
    });
    return Response.json({ enabled: true });
  }
  if (!id) return Response.json({ enabled: false });
  const result = await db
    .from("admin_push_devices")
    .select("id,endpoint,keys")
    .eq("user_id", user_id)
    .eq("id", id)
    .eq("endpoint", sub.endpoint)
    .maybeSingle();
  if (result.error) return fail();
  if (action === "test") {
    if (
      !result.data ||
      !(await deliverPush(result.data, {
        title: "LilyPique",
        body: "Notifications are enabled on this device.",
        tag: "test",
        url: "/admin/dashboard/settings?section=notifications",
      }))
    )
      return fail();
  }
  return Response.json({ enabled: !!result.data });
}
