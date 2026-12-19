"use client";
import { compareDelivery, deliveryBucket } from "@/lib/deliveries";
import { compareOrderQueue } from "@/config/vip";

import OrderDetails from "./OrderDetails";

import Image from "next/image";
import { useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export type OrderItem = {
  id: string;
  product_name: string;
  color: string | null;
  color_hex: string | null;
  image: string | null;
  price: number;
  quantity: number;
};

export type Order = {
  id: string;
  created_at: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  recipient_name: string | null;
  recipient_phone: string | null;
  confirmed_delivery_time: string | null;
  address: string;
  city: string;
  district: string;
  postal_code: string;
  note: string | null;
  delivery_zone: string;
  subtotal: number;
  shipping: number;
  grand_total: number;
  status: string;
  payment_method: string;
  payment_status: string;
  vip_member: boolean;
  vip_discount: number;
  note_card_message: string | null;
  delivery_date: string | null;
  preferred_delivery_time: string | null;
  order_items: OrderItem[];
};

const STATUS_STYLES: Record<string, string> = {
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  processing: "bg-blue-50 text-blue-700 border-blue-200",
  shipped: "bg-purple-50 text-purple-700 border-purple-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
  pending: "bg-orange-50 text-orange-700 border-orange-200",
};

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

function fmt(date: string) {
  return new Date(date).toLocaleString("en-US", {
    timeZone: "Asia/Dhaka",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function OrdersTable({
  orders: initialOrders,
  today,
  focus,
}: {
  focus?: string;
  today: string;
  orders: Order[];
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [expanded, setExpanded] = useState<string | null>(focus ?? null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [view, setView] = useState("queue");
  const [date, setDate] = useState("");
  const [search, setSearch] = useState(focus ?? "");
  const [status, setStatus] = useState("");
  const [zone, setZone] = useState("");
  const filters = [
    ["queue", "All orders"],
    ["open", "Deliveries"],
    ["overdue", "Overdue"],
    ["today", "Today"],
    ["upcoming", "Upcoming"],
    ["unscheduled", "Unscheduled"],
  ];
  const match = (order: Order, key: string) => {
    const group = deliveryBucket(order, today);
    return key === "queue" || (key === "open" ? group !== "closed" : group === key);
  };
  const visible = orders
    .filter(
      (order) =>
        match(order, view) &&
        (!date || order.delivery_date === date) &&
        (!zone || order.delivery_zone === zone) &&
        (!status || order.status.toLowerCase() === status) &&
        [
          order.id,
          order.first_name + " " + order.last_name,
          order.phone,
          order.email,
          order.recipient_name,
          order.recipient_phone,
          order.address,
          order.postal_code,
          order.city,
          order.district,
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase().replace(/^#/, "")),
    )
    .sort(view === "queue" ? compareOrderQueue : compareDelivery);

  const selected = orders.find((order) => order.id === expanded);
  const toggle = (id: string) => setExpanded((prev) => (prev === id ? null : id));

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) {
        throw new Error("Failed to update status");
      }

      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o)));
      router.refresh();
    } catch (err) {
      console.error(err);
      alert("Failed to update status. Please try again.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-wrap gap-2 p-4">
        {filters.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={view === key}
            className={`rounded-full px-4 py-2 text-sm font-medium ${view === key ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}
            onClick={() => {
              setView(key);
              setDate("");
              setStatus("");
              setZone("");
              setSearch("");
            }}
          >
            {label} · {orders.filter((order) => match(order, key)).length}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3 border-b border-zinc-200 px-4 pb-4 text-sm">
        <label className="grow">
          Search
          <input
            type="search"
            placeholder="Order ID, customer, phone or area"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1 block w-full rounded-lg border p-2"
          />
        </label>
        <label>
          Delivery date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block rounded-lg border p-2"
          />
        </label>
        <label>
          Area
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="mt-1 block rounded-lg border p-2"
          >
            <option value="">All areas</option>
            <option value="inside">Inside Dhaka</option>
            <option value="outside">Outside Dhaka</option>
          </select>
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="mt-1 block rounded-lg border p-2"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.filter(
              (s) => view === "queue" || !["delivered", "cancelled"].includes(s.value),
            ).map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="p-4 text-xs text-zinc-600" aria-live="polite">
        {visible.length} shown · Dhaka today {today} ·{" "}
        {view === "queue" ? "Pending VIP orders first" : "Open deliveries by date, VIP first on each date"}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50/50 text-zinc-500">
            <tr>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Order ID</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Placed</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Customer</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Ordered Items</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Delivery</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Total</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Payment</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap">Status</th>
              <th className="px-4 py-4 font-medium whitespace-nowrap text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-6 py-16 text-center text-zinc-400">
                  No orders match this view.
                </td>
              </tr>
            ) : (
              visible.map((order) => {
                const isOpen = expanded === order.id;
                const statusKey = order.status?.toLowerCase() ?? "pending";
                const itemCount = order.order_items?.reduce((s, i) => s + i.quantity, 0) ?? 0;
                const items = order.order_items || [];
                const previewItems = items.slice(0, 2);
                const remainingCount = items.length - previewItems.length;

                return (
                  <tr
                    key={order.id}
                    onClick={() => toggle(order.id)}
                    className={`cursor-pointer transition-colors group ${
                      isOpen ? "bg-zinc-50/90" : "hover:bg-zinc-50/60"
                    }`}
                  >
                    <td className="px-4 py-4 font-mono text-xs font-semibold text-zinc-600">
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        className="py-2 underline underline-offset-4"
                      >
                        #{order.id.slice(0, 8).toUpperCase()}
                      </button>
                    </td>
                    <td className="px-4 py-4 text-zinc-500 whitespace-nowrap">{fmt(order.created_at)}</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="font-medium text-zinc-900">
                        {order.first_name} {order.last_name}
                      </div>
                      <div className="text-xs text-zinc-400">{order.phone}</div>
                      {order.vip_member && (
                        <span className="mt-1 inline-block rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">
                          VIP · Priority handling
                        </span>
                      )}
                    </td>

                    {/* Ordered Items Preview */}
                    <td className="px-4 py-4 min-w-[260px] max-w-sm">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {previewItems.map((item) => (
                            <div
                              key={item.id}
                              className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-zinc-100 shadow-xs"
                              title={`${item.product_name} (${item.quantity}x)`}
                            >
                              {item.image ? (
                                <Image
                                  src={item.image}
                                  alt={item.product_name}
                                  fill
                                  className="object-cover"
                                  sizes="36px"
                                />
                              ) : (
                                <div className="h-full w-full bg-zinc-200" />
                              )}
                              <span className="absolute bottom-0 right-0 rounded-tl bg-black/75 px-1 py-0 text-[9px] font-bold text-white leading-tight">
                                {item.quantity}
                              </span>
                            </div>
                          ))}

                          {remainingCount > 0 && (
                            <span className="flex h-9 items-center justify-center rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-500">
                              +{remainingCount} more
                            </span>
                          )}

                          <div className="ml-1 min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-zinc-800">
                              {previewItems[0]?.product_name}
                              {items.length > 1 ? ` +${items.length - 1} other` : ""}
                            </p>
                            <span className="text-[11px] text-zinc-400">
                              {itemCount} total item{itemCount !== 1 ? "s" : ""}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4 text-zinc-500 text-xs whitespace-nowrap">
                      <div
                        className={
                          deliveryBucket(order, today) === "overdue"
                            ? "font-bold text-red-700"
                            : "font-semibold text-zinc-900"
                        }
                      >
                        {order.delivery_date ?? "Unscheduled"}{" "}
                        {deliveryBucket(order, today) === "overdue" && "· Overdue"}
                      </div>
                      <p className="max-w-48 whitespace-normal break-words text-purple-800">
                        {order.confirmed_delivery_time
                          ? "Confirmed · " + order.confirmed_delivery_time
                          : order.preferred_delivery_time
                            ? "Requested · " + order.preferred_delivery_time
                            : "Time not set"}
                      </p>
                      <div className="max-w-52 whitespace-normal break-words font-medium text-zinc-700">
                        {[order.address, order.city, order.district, order.postal_code]
                          .filter(Boolean)
                          .join(", ") || "Address unavailable"}
                      </div>
                      {order.delivery_zone && (
                        <div className="text-zinc-500 capitalize">{order.delivery_zone} Dhaka</div>
                      )}
                    </td>

                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="font-semibold text-zinc-900">
                        ৳ {Number(order.grand_total).toLocaleString("en-BD")}
                      </div>
                    </td>

                    <td className="px-4 py-4 text-xs whitespace-nowrap">
                      <div>
                        {order.payment_method === "bkash"
                          ? "bKash"
                          : order.payment_method === "nagad"
                            ? "Nagad"
                            : "Cash on Delivery"}
                      </div>
                      <div className="capitalize text-zinc-500">{order.payment_status}</div>
                    </td>

                    <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                      <div className="relative inline-flex items-center">
                        <select
                          value={statusKey}
                          disabled={updatingId === order.id}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className={`appearance-none cursor-pointer rounded-full pl-3 pr-7 py-1 text-xs font-medium border capitalize outline-none transition-all focus:ring-2 focus:ring-offset-1 focus:ring-zinc-400 disabled:opacity-50 ${STATUS_STYLES[statusKey] ?? STATUS_STYLES.pending}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-white text-zinc-800">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <div className="pointer-events-none absolute right-2 flex items-center">
                          {updatingId === order.id ? (
                            <Loader2 size={12} className="animate-spin text-zinc-500" />
                          ) : (
                            <ChevronDown size={12} className="opacity-60" />
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(order.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-2xs hover:bg-zinc-100 transition-colors"
                      >
                        <span>{isOpen ? "Hide" : "View"}</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {selected && (
        <OrderDetails
          key={selected.id}
          order={selected}
          close={() => setExpanded(null)}
          onSaved={(value) =>
            setOrders((current) =>
              current.map((row) =>
                row.id === selected.id ? { ...row, confirmed_delivery_time: value } : row,
              ),
            )
          }
        />
      )}
    </div>
  );
}
