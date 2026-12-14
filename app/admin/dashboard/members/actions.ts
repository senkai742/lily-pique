"use server";
import { createClient } from "@/utils/supabase/server";
import { orderDatabase } from "@/lib/order-database";
import { normalizeTransactionId } from "@/lib/vip-manual-payment";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function adminClient() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  const { data: admin } = await db.rpc("is_admin");
  if (!user || !admin) throw new Error("Admin access required");
  return db;
}

export async function setEarlyAccess(data: FormData) {
  const db = await adminClient();
  const id = data.get("product_id");
  if (typeof id !== "string") throw new Error("Invalid product");
  const { error } = await db.from("products").update({ vip_early_access: data.get("enabled") === "true" }).eq("id", id);
  if (error) throw new Error("Unable to update early access");
  revalidatePath("/", "layout");
}

export async function activateMembership(data: FormData) {
  const db = await adminClient();
  const { data: { user } } = await db.auth.getUser();
  const id = data.get("membership_id");
  const transaction = normalizeTransactionId(data.get("transaction_id"));
  if (typeof id !== "string" || !transaction || data.get("payment_checked") !== "on") redirect("/admin/dashboard/members?result=invalid");
  const { data: activated, error } = await orderDatabase().from("vip_memberships").update({
    status: "active", payment_transaction_id: transaction,
    activated_at: new Date().toISOString(), reviewed_by: user!.id,
  }).eq("id", id).eq("status", "pending").eq("payment_method", "bkash")
    .eq("submitted_transaction_id", transaction).select("id").maybeSingle();
  if (error || !activated) redirect("/admin/dashboard/members?result=failed");
  revalidatePath("/", "layout");
  redirect("/admin/dashboard/members?result=activated");
}
