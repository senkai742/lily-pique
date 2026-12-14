"use server";
import {disconnectDevice} from "@/lib/push-device";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

export async function signOut() {
  const db = await createClient();
  await disconnectDevice();
  await db.auth.signOut({scope:"local"});
  redirect("/account");
}

function field(data: FormData, key: string) {
  return String(data.get(key) ?? "").trim();
}

export async function saveContact(data: FormData) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/account");
  const first_name = field(data, "first_name"),
    last_name = field(data, "last_name"),
    contact_phone = field(data, "phone");
  if (
    !first_name ||
    !last_name ||
    first_name.length > 80 ||
    last_name.length > 80 ||
    !/^[+0-9 ()-]{7,25}$/.test(contact_phone)
  )
    redirect("/account?notice=invalid");
  const { error } = await db.auth.updateUser({ data: { first_name, last_name, contact_phone } });
  redirect("/account?notice=" + (error ? "error" : "profile"));
}

export async function writeAddress(data: FormData) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || user.id !== field(data, "userId")) return "error";
  const id = field(data, "address_id");
  const book = db.from("customer_addresses");
  if (id && data.get("operation") === "delete") {
    const { error } = await book.delete().eq("user_id", user.id).eq("id", id).select("id").single();
    return error ? "error" : "removed";
  }
  const address = {
    label: field(data, "label"),
    address: field(data, "address"),
    city: field(data, "city"),
    district: field(data, "district"),
    postal_code: field(data, "postal_code"),
    delivery_zone: field(data, "delivery_zone"),
  };
  if (
    Object.values(address).some((value) => !value) ||
    !["inside", "outside"].includes(address.delivery_zone)
  )
    return "invalid";
  const query = id
    ? book.update(address).eq("user_id", user.id).eq("id", id)
    : book.insert({ ...address, user_id: user.id });
  const { error } = await query.select("id").single();
  return error?.code === "23505" ? "duplicate" : error ? "error" : "address";
}

export async function manageAddress(data: FormData) {
  redirect("/account?notice=" + (await writeAddress(data)) + "#addresses");
}

export async function reorderItems(id: string) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data: order } = await db
    .from("orders")
    .select("order_items(product_id,color,quantity)")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();
  if (!order?.order_items.length) return null;
  const ids = order.order_items.map((item) => item.product_id.slice(0, 36));
  const { data: products } = await db
    .from("products")
    .select("id,name,product_variants(color,hex_code,images,price)")
    .in("id", ids)
    .eq("status", "active");
  const items = order.order_items.map((item, i) => {
    const product = products?.find((p) => p.id === ids[i]);
    const option = product?.product_variants.find((v) => v.color === item.color);
    if (!product || !option?.images?.[0] || !(Number(option.price) > 0)) return null;
    return {
      id: product.id + "-" + option.color,
      name: product.name,
      category: "",
      price: Number(option.price),
      quantity: item.quantity,
      image: option.images[0],
      color: option.color,
      colorHex: option.hex_code,
    };
  });
  if (items.some((item) => !item)) return null;
  return items.filter((item) => item !== null);
}
