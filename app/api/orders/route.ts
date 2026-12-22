import { aiubDiscount } from "@/config/aiub";
import { uploadCard, removeCard } from "@/lib/aiub-card";
import { notifyAdmins } from "@/lib/admin-alerts";
import { notifyCustomer } from "@/lib/transactional-email";
import { NextRequest, NextResponse } from "next/server";
import { orderDatabase } from "@/lib/order-database";
import { getDeliveryCharge } from "@/config/order-policy";
import { customerContext } from "@/lib/customer";
import { validDeliveryDate, vipDiscount } from "@/config/vip";

export async function POST(req: NextRequest) {
  try {
    const supabase = orderDatabase();
    const form = req.headers?.get("content-type")?.startsWith("multipart/form-data")
      ? await req.formData()
      : null;
    const body = form ? JSON.parse(String(form.get("order"))) : await req.json();
    const aiub = body.aiub === true;
    const pickup = body.pickup === true;
    if ((pickup && !aiub) || (aiub && form?.get("consent") !== "on")) {
      return NextResponse.json({ error: "Please confirm AIUBian verification." }, { status: 400 });
    }
    if (pickup)
      Object.assign(body, {
        delivery_zone: "inside",
        address: "AIUB campus pickup",
        city: "Dhaka",
        district: "Dhaka",
        postal_code: "",
        recipient_name: null,
        recipient_phone: null,
      });
    const { first_name, last_name, email, phone, address, city, district, postal_code, note, items } = body;

    const { user, membership } = await customerContext();
    const isVip = membership?.status === "active";
    if (aiub && isVip && !pickup)
      return NextResponse.json(
        {
          error: "Your VIP discount applies automatically. Select the AIUBian Offer only for campus pickup.",
        },
        { status: 400 },
      );
    if (!validDeliveryDate(body.delivery_date)) {
      return NextResponse.json(
        { error: "Choose an event date at least 4 days in advance." },
        { status: 400 },
      );
    }
    const noteCard = body.note_card_message ?? "";
    const eventTime = body.event_time;
    if (typeof eventTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime)) {
      return NextResponse.json({ error: "Choose an event time in Dhaka time." }, { status: 400 });
    }
    if (typeof noteCard !== "string" || noteCard.length > 500 || (!isVip && noteCard.trim())) {
      return NextResponse.json({ error: "Please check your VIP note card." }, { status: 400 });
    }
    const recipientName = body.recipient_name ?? "";
    const recipientPhone = body.recipient_phone ?? "";
    if (
      typeof recipientName !== "string" ||
      typeof recipientPhone !== "string" ||
      recipientName.length > 120 ||
      recipientPhone.length > 30 ||
      ((body.recipient_name != null || body.recipient_phone != null) &&
        (!recipientName.trim() ||
          !/^\+?[0-9 ()-]+$/.test(recipientPhone.trim()) ||
          !/^\d{7,15}$/.test(recipientPhone.replace(/\D/g, ""))))
    ) {
      return NextResponse.json(
        { error: "Enter the recipient’s name and a valid phone number." },
        { status: 400 },
      );
    }
    const deliveryZone = body.delivery_zone;
    if ((deliveryZone !== "inside" && deliveryZone !== "outside") || body.policy_accepted !== true) {
      return NextResponse.json(
        { error: "Please select a delivery area and agree to the order policies." },
        { status: 400 },
      );
    }

    const paymentMethod = body.payment_method ?? "cod";
    if (
      paymentMethod !== "cod" ||
      ![first_name, last_name, email, phone, address, city, district, ...(pickup ? [] : [postal_code])].every(
        (value) => typeof value === "string" && value.trim().length > 0 && value.length <= 500,
      ) ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 100
    ) {
      return NextResponse.json({ error: "Please check your contact details and cart." }, { status: 400 });
    }
    const pricedItems = [];
    for (const item of items) {
      const productId = String(item.id).slice(0, 36);
      if (
        !/^[0-9a-f-]{36}$/i.test(productId) ||
        typeof item.color !== "string" ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 100
      ) {
        return NextResponse.json({ error: "Invalid cart item." }, { status: 400 });
      }
      const [{ data: product, error: productError }, { data: variant, error: variantError }] =
        await Promise.all([
          supabase.from("products").select("id, name").eq("id", productId).eq("status", "active").single(),
          supabase
            .from("product_variants")
            .select("price, color, hex_code, images")
            .eq("product_id", productId)
            .eq("color", item.color)
            .single(),
        ]);
      if (
        productError ||
        variantError ||
        !product ||
        !variant ||
        !Number.isFinite(Number(variant.price)) ||
        Number(variant.price) <= 0
      ) {
        return NextResponse.json(
          { error: "A product is no longer available. Please refresh your cart." },
          { status: 400 },
        );
      }
      pricedItems.push({
        id: product.id,
        name: product.name,
        color: variant.color,
        colorHex: variant.hex_code,
        image: variant.images?.[0] ?? null,
        price: Number(variant.price),
        quantity: item.quantity,
      });
    }
    const subtotal =
      pricedItems.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100;
    const studentSavings = aiub ? aiubDiscount(subtotal, isVip) : 0;
    const discount = vipDiscount(subtotal, isVip) + studentSavings;
    const unitCount = pricedItems.reduce((count, item) => count + item.quantity, 0);
    const shipping = pickup ? 0 : getDeliveryCharge(deliveryZone, subtotal - discount, unitCount);
    const grand_total = Math.round((subtotal - discount + shipping) * 100) / 100;
    if (
      typeof body.grand_total !== "number" ||
      !Number.isFinite(body.grand_total) ||
      Math.round(body.grand_total * 100) !== Math.round(grand_total * 100)
    ) {
      return NextResponse.json(
        { error: "Your prices or membership status changed. Refresh checkout before paying." },
        { status: 409 },
      );
    }

    const ref = aiub && form ? await uploadCard(form.get("card"), form.get("aiubNumber")) : null;
    if (aiub && !ref)
      return NextResponse.json(
        {
          error:
            "Enter your AIUB ID (XX-XXXXX-X) and upload a clear photo at least 300 pixels on each side, up to 3 MB.",
        },
        { status: 400 },
      );
    // Insert the order
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        user_id: user?.id ?? null,
        vip_member: isVip,
        vip_discount: vipDiscount(subtotal, isVip),
        ...(ref && {
          aiub_ref: ref,
          aiub_state: "pending",
          aiub_discount: studentSavings,
          aiub_pickup: pickup,
          aiub_changed_at: new Date().toISOString(),
        }),
        note_card_message: isVip ? noteCard.trim() || null : null,
        delivery_date: body.delivery_date,
        preferred_delivery_time: eventTime,
        ...(recipientName.trim() && {
          recipient_name: recipientName.trim(),
          recipient_phone: recipientPhone.trim(),
        }),
        first_name,
        last_name,
        email,
        phone,
        address,
        city,
        district,
        postal_code,
        note: note || null,
        delivery_zone: deliveryZone,
        subtotal,
        shipping,
        grand_total,
        status: "pending",
        payment_method: paymentMethod,
        payment_status: "unpaid",
        payment_token: null,
      })
      .select("id")
      .single();

    if (orderError || !order) {
      if (ref) await removeCard(ref);
      console.error("Order insert error:", orderError?.code);
      return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
    }

    // Insert order items
    const orderItems = pricedItems.map((item) => ({
      order_id: order.id,
      product_id: String(item.id),
      product_name: item.name,
      color: item.color || null,
      color_hex: item.colorHex || null,
      image: item.image,
      price: item.price,
      quantity: item.quantity,
    }));

    const { error: itemsError } = await supabase.from("order_items").insert(orderItems);

    if (itemsError) {
      if (ref) await removeCard(ref);
      console.error("Order items insert error:", itemsError.code);
      await supabase.from("orders").delete().eq("id", order.id);
      return NextResponse.json({ error: "Failed to save order items" }, { status: 500 });
    }

    notifyAdmins("order", order.id);
    notifyCustomer(email, {
      kind: "receipt",
      id: order.id,
      items: pricedItems,
      total: grand_total,
      delivery: `${body.delivery_date} at ${eventTime} (Dhaka time)`,
      discount,
      shipping,
      aiub,
      pickup,
      studentSavings,
    });
    return NextResponse.json({ orderId: order.id }, { status: 201 });
  } catch (err) {
    console.error("Order creation failed");
    if (err instanceof SyntaxError)
      return NextResponse.json({ error: "Invalid order data" }, { status: 400 });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
