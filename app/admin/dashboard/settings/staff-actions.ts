"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { sendStaffInvitation } from "@/lib/transactional-email";

const path = "/admin/dashboard/settings";
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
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
  const operation = String(form.get("operation") ?? "");
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const id = String(form.get("id") ?? "");
  if (!["invite", "promote", "remove", "cancel"].includes(operation)) finish("invalid");
  if (["remove", "cancel"].includes(operation) && !uuid.test(id)) finish("invalid");
  if (operation === "remove" && id === user.id) finish("protected");
  if (operation === "invite" && !process.env.RESEND_API_KEY) finish("no_key");
  const { data, error } = await db.rpc("manage_staff", {
    operation,
    target_email: email,
    target_id: id || null,
  });
  if (error || typeof data !== "string") finish("error");
  if (operation === "invite" && uuid.test(data)) {
    const sent = await sendStaffInvitation(email, data);
    if (!sent) {
      const cancelled = await db.rpc("manage_staff", {
        operation: "cancel",
        target_id: data,
        target_email: null,
      });
      finish(cancelled.error ? "check_invite" : "mail_failed");
    }
    finish("invited");
  }
  finish(data);
}

export async function acceptStaffInvitation(form: FormData) {
  const id = String(form.get("id") ?? "");
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/account?invite=1");
  if (!uuid.test(id) || !(await db.rpc("accept_admin_invite", { invite_id: id })).data)
    redirect("/account?notice=invite_failed");
  revalidatePath("/admin/dashboard", "layout");
  redirect("/admin/dashboard");
}
