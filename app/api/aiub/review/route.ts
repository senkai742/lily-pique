import { randomUUID } from "node:crypto";
import { createClient } from "@/utils/supabase/server";
import { orderDatabase } from "@/lib/order-database";
import { cards, removeCard } from "@/lib/aiub-card";
import { notifyCustomer } from "@/lib/transactional-email";
import { onHold } from "@/config/aiub";

export async function POST(request: Request) {
  const session = await createClient();
  if (!(await session.rpc("is_admin")).data) return new Response(null, { status: 403 });
  const { id, action, revision } = await request.json();
  const db = orderDatabase();
  const { data: order } = await db
    .from("orders")
    .select("id,email,aiub_ref,aiub_state,aiub_changed_at,aiub_pickup")
    .eq("id", id)
    .eq("status", "pending")
    .maybeSingle();
  const conflict = () =>
    Response.json({ error: "Order changed. Refresh before reviewing." }, { status: 409 });
  if (!order || !onHold(order.aiub_state) || revision !== order.aiub_changed_at) return conflict();
  const pending = order.aiub_state === "pending";
  if (action === "view" && pending) {
    const { data } = await cards().download(order.aiub_ref + ".json");
    if (!data) return Response.json({ error: "Photo unavailable. Request a new one." }, { status: 404 });
    return new Response(data, {
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  }
  if (
    !["approve", "reject", "photo", "cancel", "resend"].includes(action) ||
    (action === "approve" && !pending) ||
    (action === "resend" && pending)
  )
    return conflict();
  if (action === "approve" && !(await cards().download(order.aiub_ref + ".json")).data) return conflict();
  const state =
    action === "approve"
      ? "approved"
      : action === "cancel"
        ? "cancelled"
        : action === "reject"
          ? "rejected"
          : action === "photo"
            ? "photo"
            : order.aiub_state;
  const token = state === "photo" || state === "rejected" ? randomUUID() : undefined;
  const { data, error } = await db
    .from("orders")
    .update({
      aiub_state: state,
      aiub_ref: token ?? null,
      aiub_changed_at: new Date().toISOString(),
      ...(state === "cancelled" ? { status: "cancelled" } : {}),
    })
    .eq("id", id)
    .eq("status", "pending")
    .eq("aiub_ref", order.aiub_ref)
    .select("aiub_state,aiub_changed_at,status")
    .maybeSingle();
  if (error || !data) return conflict();
  if (pending) await removeCard(order.aiub_ref);
  const message =
    state === "approved"
      ? "Your AIUBian Offer is approved." +
        (order.aiub_pickup ? " Bring your original AIUB ID when you collect your bouquet." : "")
      : state === "cancelled"
        ? "Your order was cancelled."
        : state === "photo"
          ? "We need a clearer photo of your full AIUB ID. Please upload it using the link below."
          : "We could not verify your AIUBian Offer. Your order is on hold. Review the revised price and choose whether to continue or cancel.";
  notifyCustomer(order.email, { kind: "aiub", id, message, token });
  return Response.json(
    { order: data, token, emailConfigured: !!process.env.RESEND_API_KEY },
    { headers: { "Cache-Control": "no-store" } },
  );
}
