import { createClient } from "@/utils/supabase/server";
import { dhakaDate } from "@/lib/deliveries";
import OrdersTable, { type Order } from "./OrdersTable";

export default async function AdminOrders({searchParams}:{searchParams:Promise<{focus?:string}>}) {
  const {focus}=await searchParams;
  const supabase = await createClient();

  const { data: orders, error } = await supabase
    .from("orders")
    .select(
      `
      id, created_at, aiub_state, aiub_pickup, aiub_changed_at, aiub_discount,
      first_name, last_name, email, phone,
      address, city, district, postal_code, note, recipient_name, recipient_phone, confirmed_delivery_time,
      vip_member, vip_discount, note_card_message, delivery_date, preferred_delivery_time, delivery_zone, subtotal, shipping, grand_total, status, payment_method, payment_status,
      order_items (
        id, product_name, color, color_hex, image, price, quantity
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Orders fetch error:", error);
  }

  const rows = (orders as Order[] | null) ?? [];

  return (
    <div className="p-3 md:p-8">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Orders</h1>
          <p className="mt-1 hidden text-sm text-zinc-500 lg:block">
            {rows.length} order{rows.length !== 1 ? "s" : ""} total · Select a row for order details
          </p>
        </div>
      </div>
      {error ? (
        <p role="alert">Couldn’t load orders. Refresh and try again.</p>
      ) : (
        <OrdersTable key={focus} focus={focus} orders={rows} today={dhakaDate()} />
      )}
    </div>
  );
}
