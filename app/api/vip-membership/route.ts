import {notifyAdmins} from "@/lib/admin-alerts";
import { customerContext } from "@/lib/customer";
import { orderDatabase } from "@/lib/order-database";
import { normalizePhone, VIP_FEE } from "@/config/vip";
import { membershipPaymentSettings, normalizeTransactionId } from "@/lib/vip-manual-payment";

export async function POST(request: Request) {
  try {
    const { user, membership } = await customerContext();
    if (!user?.email || !user.email_confirmed_at) return Response.json({ error: "Please sign in with a verified email first." }, { status: 401 });
    if (membership) return Response.json({ error: membership.status === "active" ? "Your membership is already active." : "Your membership request already exists. Please contact us for help." }, { status: 409 });
    if (!membershipPaymentSettings()) return Response.json({ error: "Membership payment instructions are currently unavailable. Please contact us." }, { status: 503 });
    const body = await request.json();
    const phone = typeof body.phone === "string" ? normalizePhone(body.phone) : null;
    const transaction = normalizeTransactionId(body.transaction_id);
    if (!phone || !transaction || typeof body.full_name !== "string" || !body.full_name.trim() || body.full_name.length > 120 || body.terms_accepted !== true) {
      return Response.json({ error: "Enter your name, phone number and bKash transaction ID, and accept the member terms." }, { status: 400 });
    }
    const {data:requestRow, error } = await orderDatabase().from("vip_memberships").insert({
      user_id: user.id, email: user.email, full_name: body.full_name.trim(), phone,
      fee: VIP_FEE, status: "pending", payment_method: "bkash", submitted_transaction_id: transaction,
    }).select("id").single();
    if (error) return Response.json({ error: error.code === "23505" ? "A request already exists for this account, phone or transaction ID. Please contact us." : "Unable to save your request. Please try again." }, { status: error.code === "23505" ? 409 : 500 });
    notifyAdmins("membership",requestRow!.id);
    return Response.json({ submitted: true }, { status: 201 });
  } catch {
    return Response.json({ error: "Unable to submit your request. Please try again." }, { status: 500 });
  }
}
