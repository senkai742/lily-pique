"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { orderDatabase } from "@/lib/order-database";

const path = "/admin/dashboard/settings";
function finish(result: string): never {
  revalidatePath(path);
  redirect(path + "?staff=" + result + "#staff");
}

export async function manageStaff(form: FormData) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !(await db.rpc("is_store_owner")).data) finish("denied");
  const admin = orderDatabase();
  const operation = form.get("operation");
  if (operation === "remove") {
    const id = form.get("id");
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id) || id === user.id) finish("protected");
    const { error } = await admin
      .from("admin_users")
      .delete()
      .eq("user_id", id)
      .eq("is_owner", false)
      .select("user_id")
      .single();
    finish(error ? "error" : "removed");
  }
  if (operation !== "create") finish("invalid");
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = form.get("password");
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  )
    finish("invalid");

  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.code === "user_already_exists") finish("taken");
    finish(error?.code === "weak_password" ? "weak" : "error");
  }

  // Grant access only to the identity created by this request.
  const id = data.user.id;
  const { error: grantError } = await admin.from("admin_users").insert({ user_id: id, is_owner: false });
  if (grantError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(id);
    finish(cleanupError ? "incomplete" : "error");
  }
  finish("created");
}
