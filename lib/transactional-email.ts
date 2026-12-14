import { after } from "next/server";
import { money } from "@/lib/money";
import { VIP_DISCOUNT_PERCENT } from "@/config/vip";

type Receipt = {
  kind: "receipt";
  id: string;
  total: number;
  delivery: string;
  shipping: number;
  discount: number;
  items: { name: string; quantity: number; price: number }[];
};
type Status = { kind: "status"; id: string; status: string };
type Event = { kind: "staff"; id: string } | Receipt | Status | { kind: "membership"; id: string };

const site = "https://www.lilypique.com";
const escapeHtml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export function renderEmail(event: Event) {
  const staff = event.kind === "staff";
  const vip = event.kind === "membership";
  const code = "#" + event.id.slice(0, 8).toUpperCase();
  const url =
    site +
    (staff
      ? "/account?invite=1"
      : vip
        ? "/vip-membership"
        : "/track-order?id=" + encodeURIComponent(event.id));
  const button = staff ? "Review invitation" : vip ? "View my benefits" : "Track my order";
  const subject = staff
    ? "You’re invited to manage LilyPique"
    : vip
      ? "Your VIP Bloom Club membership is active"
      : event.kind === "receipt"
        ? `Order ${code} received`
        : `Order ${code} · ${event.status}`;
  const lines = staff
    ? [
        "The store owner has invited you to join the LilyPique team as an administrator.",
        "Sign in or create an account using this email address. Verify your email, then choose Accept invitation in My Account.",
        "This invitation expires in seven days. If you weren’t expecting it, you can ignore this message.",
      ]
    : vip
      ? [
          `Welcome to VIP Bloom Club! Sign in to save ${VIP_DISCOUNT_PERCENT}% on products and receive priority order processing for life.`,
        ]
      : event.kind === "receipt"
        ? [
            "Thank you for choosing LilyPique. We’ll call to confirm your delivery details.",
            ...event.items.map(
              (item) => `${item.quantity} × ${item.name} — ${money(item.quantity * item.price)}`,
            ),
            ...(event.discount > 0 ? ["VIP savings − " + money(event.discount)] : []),
            "Delivery charge " + money(event.shipping),
            "Cash on delivery " + money(event.total),
            "Requested delivery date " + event.delivery,
          ]
        : [`Your order status is now ${event.status}. You can view the latest details using the link below.`];
  const text = ["LilyPique", subject, ...lines, button + " " + url].join("\n\n");
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f8f3f6;color:#493746;font:16px/1.6 Arial,sans-serif;padding:24px 12px">
  <div style="margin:auto;max-width:540px;background:white;border-radius:18px;overflow:hidden">
  <div style="background:#51394d;color:white;padding:22px 26px;font:28px Georgia,serif">LilyPique</div>
  <div style="padding:26px"><h1 style="font:26px Georgia,serif;margin:0 0 20px">${escapeHtml(subject)}</h1>
  ${lines.map((line) => `<p style="margin:8px 0">${escapeHtml(line)}</p>`).join("")}
  <a href="${url}" style="display:inline-block;background:#684366;color:white;text-decoration:none;border-radius:30px;padding:12px 22px;margin-top:18px">${button}</a>
  <p style="font-size:13px;margin-top:26px">Questions? <a href="${site}/contact" style="color:#684366">Contact LilyPique</a></p></div></div></body></html>`;
  return { subject: "LilyPique · " + subject, html, text };
}

export function notifyCustomer(email: string, event: Event) {
  if (typeof email !== "string" || !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(email)) return;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("RESEND_API_KEY missing, skipped", event.kind);
    return;
  }
  after(async () => {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          ...(event.kind === "status" ? {} : { "Idempotency-Key": event.kind + "-" + event.id }),
        },
        body: JSON.stringify({
          from: "LilyPique <noreply@lilypique.com>",
          to: [email],
          ...renderEmail(event),
        }),
      });
      if (!response.ok) console.error("Email rejected", event.kind, event.id, response.status);
    } catch {
      console.error("Email delivery failed", event.kind, event.id);
    }
  });
}

export async function sendStaffInvitation(email: string, id: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "admin-invite-" + id,
      },
      body: JSON.stringify({
        from: "LilyPique <noreply@lilypique.com>",
        to: [email],
        ...renderEmail({ kind: "staff", id }),
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
