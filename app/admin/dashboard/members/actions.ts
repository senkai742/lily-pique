"use server";
import { createClient } from "@/utils/supabase/server";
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
