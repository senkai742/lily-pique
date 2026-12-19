import { notifyCustomer } from "@/lib/transactional-email";
import { createClient } from "@/utils/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient();
    const { data: admin } = await supabase.rpc("is_admin");
    if (!admin) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    const { id } = await params;
    const body = await request.json();
    const { status } = body;

    if (Object.hasOwn(body, "confirmed_delivery_time")) {
      const time = body.confirmed_delivery_time;
      if (typeof time !== "string" || time.length > 120 || status !== undefined) {
        return NextResponse.json({ error: "Invalid delivery time" }, { status: 400 });
      }
      const { data, error } = await supabase.from("orders")
        .update({ confirmed_delivery_time: time.trim() || null })
        .eq("id", id).neq("status", "cancelled").neq("status", "delivered")
        .select("confirmed_delivery_time").maybeSingle();
      if (error || !data) return NextResponse.json({ error: "Unable to save the time. Refresh the order." }, { status: error ? 500 : 409 });
      return NextResponse.json(data);
    }

    const validStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
    if (typeof status !== "string" || !validStatuses.includes(status.toLowerCase())) {
      return NextResponse.json({ error: "Invalid status value" }, { status: 400 });
    }

    const { data: changed, error } = await supabase
      .from("orders")
      .update({ status: status.toLowerCase() })
      .eq("id", id)
      .neq("status", status.toLowerCase())
      .select("id,email")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (changed)
      notifyCustomer(changed.email, { kind: "status", id: changed.id, status: status.toLowerCase() });
    return NextResponse.json({ success: true, status: status.toLowerCase() });
  } catch (err) {
    console.error("Order status update error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
