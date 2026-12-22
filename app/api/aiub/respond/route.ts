import { orderDatabase } from "@/lib/order-database";
import { uploadCard, removeCard } from "@/lib/aiub-card";
import { getDeliveryCharge } from "@/config/order-policy";
import { notifyCustomer } from "@/lib/transactional-email";
import { money } from "@/lib/money";

export async function POST(request: Request) {
  const form = await request.formData();
  const token = form.get("token");
  const action = form.get("action");
  const fail = (error: string, status = 400) => Response.json({ error }, { status });
  const expired = () => fail("This link has expired or was already used. Contact LilyPique for help.", 409);
  if (typeof token !== "string" || !/^[a-f0-9-]{36}$/.test(token)) return expired();
  const db = orderDatabase();
  const { data: order } = await db
    .from("orders")
    .select(
      "id,email,aiub_state,aiub_pickup,aiub_changed_at,subtotal,vip_discount,grand_total,delivery_zone,order_items(quantity)",
    )
    .eq("aiub_ref", token)
    .eq("status", "pending")
    .in("aiub_state", ["photo", "rejected"])
    .maybeSingle();
  if (!order || Date.parse(order.aiub_changed_at) < Date.now() - 7 * 86400000) return expired();
  const pickup = order.aiub_pickup;
  const rejected = order.aiub_state === "rejected";
  const subtotal = Number(order.subtotal) - Number(order.vip_discount);
  const count = order.order_items.reduce((sum: number, item: { quantity: number }) => sum + item.quantity, 0);
  const inside = getDeliveryCharge("inside", subtotal, count);
  const outside = getDeliveryCharge("outside", subtotal, count);
  if (action === "read")
    return Response.json(
      {
        code: order.id.slice(0, 8).toUpperCase(),
        pickup,
        rejected,
        subtotal,
        inside,
        outside,
        zone: order.delivery_zone,
        original: Number(order.grand_total),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  let replacement: string | null = null;
  let patch: Record<string, unknown>;
  let message: string;
  if (action === "cancel") {
    patch = { status: "cancelled", aiub_state: "cancelled" };
    message = "Your order was cancelled.";
  } else if (action === "replace" && !rejected && form.get("consent") === "on") {
    replacement = await uploadCard(form.get("card"), form.get("aiubNumber"));
    if (!replacement)
      return fail(
        "Check your ID number and upload a clear photo at least 300 pixels on each side, up to 3 MB.",
      );
    patch = { aiub_state: "pending" };
    message = "Your new AIUB ID photo is awaiting review.";
  } else if (action === "accept" && rejected) {
    const zone = pickup ? form.get("zone") : order.delivery_zone;
    const address: Record<string, string> = {};
    if (zone !== "inside" && zone !== "outside") return fail("Select the delivery area.");
    if (pickup)
      for (const key of ["address", "city", "district", "postal_code"]) {
        const value = form.get(key);
        if (typeof value !== "string" || !value.trim() || value.length > 500)
          return fail("Complete the delivery address.");
        address[key] = value.trim();
      }
    const shipping = zone === "inside" ? inside : outside;
    const grand_total = Math.round((subtotal + shipping) * 100) / 100;
    if (form.get("total") !== String(grand_total))
      return fail("Prices changed. Refresh to review the total.", 409);
    patch = {
      ...address,
      delivery_zone: zone,
      shipping,
      grand_total,
      aiub_state: "regular",
      aiub_discount: 0,
      aiub_pickup: false,
    };
    message = "You accepted the revised total of " + money(grand_total) + ". Your order can now proceed.";
  } else return fail("Invalid response.");
  const { data } = await db
    .from("orders")
    .update({ ...patch, aiub_ref: replacement, aiub_changed_at: new Date().toISOString() })
    .eq("id", order.id)
    .eq("aiub_ref", token)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (!data) {
    if (replacement) await removeCard(replacement);
    return expired();
  }
  notifyCustomer(order.email, { kind: "aiub", id: order.id, message });
  return Response.json({ message });
}
