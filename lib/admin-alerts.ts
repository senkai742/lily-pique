import { siteConfig } from "@/config/site";
import { after } from "next/server";
import { sendNotification } from "web-push";
import { orderDatabase } from "@/lib/order-database";

export type Device = { id: string; endpoint: string; keys: { auth: string; p256dh: string } };
export function validSubscription(value: unknown): value is Omit<Device, "id"> {
  if (!value || typeof value !== "object") return false;
  const { endpoint, keys } = value as Device;
  if (
    typeof endpoint !== "string" ||
    endpoint.length > 2048 ||
    typeof keys?.auth !== "string" ||
    typeof keys?.p256dh !== "string"
  )
    return false;
  if (!/^[\w-]{22}$/.test(keys.auth) || !/^[\w-]{87}$/.test(keys.p256dh)) return false;
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}
export async function deliverPush(
  device: Device,
  payload: { title: string; body: string; url: string; tag: string },
) {
  const publicKey = process.env.VAPID_PUBLIC_KEY,
    privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey || !validSubscription(device)) return false;
  try {
    await sendNotification(device, JSON.stringify(payload), {
      TTL: 86400,
      urgency: "high",
      timeout: 8000,
      vapidDetails: { subject: "mailto:" + siteConfig.emails[0], publicKey, privateKey },
    });
    return true;
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410)
      await orderDatabase().from("admin_push_devices").delete().eq("id", device.id);
    else console.error("Push failed", status);
    return false;
  }
}

export function notifyAdmins(kind: "order" | "membership", id: string) {
  after(async () => {
    try {
      const db = orderDatabase();
      const admins = await db.from("admin_users").select("user_id");
      if (admins.error) throw admins.error;
      if (!admins.data.length) return;
      const inbox = await db
        .from("admin_notifications")
        .upsert(
          admins.data.map(({ user_id }) => ({ user_id, kind, resource_id: id })),
          { onConflict: "user_id,kind,resource_id", ignoreDuplicates: true },
        )
        .select("id,user_id");
      if (inbox.error) throw inbox.error;
      if (!inbox.data.length) return;
      const devices = await db
        .from("admin_push_devices")
        .select("id,user_id,endpoint,keys")
        .in(
          "user_id",
          inbox.data.map((row) => row.user_id),
        );
      if (devices.error) throw devices.error;
      await Promise.all(
        devices.data.map((device) => {
          const item = inbox.data.find((row) => row.user_id === device.user_id)!;
          return deliverPush(device, {
            title: kind === "order" ? "LilyPique · New order" : "LilyPique · New VIP membership request",
            body:
              kind === "order"
                ? "Open the dashboard to review this order."
                : "Review the bKash transaction before activating membership.",
            tag: item.id,
            url: "/admin/dashboard/notifications?open=" + item.id,
          });
        }),
      );
    } catch (error) {
      console.error("Admin notification failed", (error as { code?: string }).code);
    }
  });
}
