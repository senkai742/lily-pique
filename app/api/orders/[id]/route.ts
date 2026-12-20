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

    if (["delivery_date", "event_time", "preferred_delivery_time", "confirmed_delivery_time"].some(field => Object.hasOwn(body, field))) {
      return NextResponse.json({ error: "The customer sets the event schedule at checkout." }, { status: 400 });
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
