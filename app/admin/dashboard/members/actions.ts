"use server";
import { notifyCustomer } from "@/lib/transactional-email";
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
    .eq("submitted_transaction_id", transaction).select("id,email").maybeSingle();
  if (error || !activated) redirect("/admin/dashboard/members?result=failed");
  notifyCustomer(activated.email,{kind:"membership",id:activated.id});
  revalidatePath("/", "layout");
  redirect("/admin/dashboard/members?result=activated");
}
