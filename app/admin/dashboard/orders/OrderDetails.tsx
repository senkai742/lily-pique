import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CalendarDays, ChevronDown, Copy, MapPin, MessageCircle, Phone, X } from "lucide-react";
import { eventTimeLabel } from "@/lib/deliveries";
import { money } from "@/lib/money";
import AiubReview from "./AiubReview";
import { onHold } from "@/config/aiub";
import type { Order } from "./OrdersTable";

const action = "inline-flex min-h-11 items-center gap-2 font-medium text-[#70416b] hover:underline";
const summary =
  "group flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-zinc-900 [&::-webkit-details-marker]:hidden";
const chevron = <ChevronDown size={17} className="shrink-0 text-zinc-500 group-open:rotate-180" />;

export function deliveryDate(date: string | null) {
  if (!date) return "Unscheduled";
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function Contact({ name, phone }: { name: string; phone: string }) {
  const whatsapp = phone.replace(/\D/g, "").replace(/^01(?=\d{9}$)/, "8801");
  return (
    <div>
      <p className="text-base font-semibold text-zinc-900">{name}</p>
      <div className="flex flex-wrap gap-x-5">
        <a className={action} href={`tel:${phone}`}>
          <Phone size={16} />
          {phone}
        </a>
        {whatsapp && (
          <a className={action} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
            <MessageCircle size={16} />
            WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}

export default function OrderDetails({
  order,
  close,
  update,
}: {
  order: Order;
  close: () => void;
  update:(patch:Partial<Order>)=>void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copy, setCopy] = useState("Copy address");
  useEffect(() => {
    ref.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  const address = [
    order.address,
    order.city,
    order.city?.trim().toLowerCase() === order.district?.trim().toLowerCase() ? null : order.district,
    order.postal_code,
  ]
    .filter(Boolean)
    .join(", ");
  const total = Number(order.grand_total);
  const hasRecipient = order.recipient_name && order.recipient_phone;
  const name = order.first_name + " " + order.last_name;

  const due = order.status === "cancelled" || order.payment_status === "paid" ? 0 : total;
  return (
    <dialog
      ref={ref}
      onClose={close}
      aria-labelledby="order-title"
      className="fixed inset-0 m-auto h-dvh max-h-dvh w-screen max-w-none overflow-y-auto overscroll-contain bg-white text-sm text-zinc-700 shadow-xl outline-none backdrop:bg-black/40 sm:h-auto sm:max-h-[90dvh] sm:max-w-xl sm:rounded-2xl [overflow-wrap:anywhere]"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-zinc-100 bg-white px-4 py-3 sm:px-6">
        <div>
          <h2 id="order-title" className="text-lg font-semibold text-zinc-900">
            Order #{order.id.slice(0, 8).toUpperCase()}
          </h2>
          <p className="capitalize text-zinc-600">
            {order.status}
            {order.vip_member && <span className="font-medium text-purple-800"> · VIP priority</span>}
          </p>
        </div>
        <button
          aria-label="Close order"
          onClick={() => ref.current?.close()}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-zinc-100 focus-visible:ring-2 focus-visible:ring-purple-500"
        >
          <X size={19} />
        </button>
      </header>
      <div className="divide-y divide-zinc-200 px-4 pb-8 sm:px-6">
        <AiubReview order={order} update={update}/>
        <section className="py-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
            <CalendarDays size={18} className="shrink-0 text-[#70416b]" />
            Event · {deliveryDate(order.delivery_date)}
          </h3>
          {order.preferred_delivery_time && (
            <p className="mt-1 font-medium text-[#70416b]">{eventTimeLabel(order.preferred_delivery_time)} (Dhaka)</p>
          )}
          {order.confirmed_delivery_time && <p>Previously confirmed delivery · {order.confirmed_delivery_time}</p>}
          <div className="mt-3">
            {hasRecipient && <p className="mb-1 text-zinc-500">Recipient</p>}
            <Contact name={order.recipient_name || name} phone={order.recipient_phone || order.phone} />
          </div>
          <p className="mt-1 whitespace-pre-line text-base leading-6 text-zinc-900">
            {order.aiub_pickup?"AIUB campus pickup":address || "Address unavailable"}
          </p>
          {!order.aiub_pickup && order.delivery_zone && (
            <p className="mt-1 capitalize text-zinc-500">{order.delivery_zone} Dhaka</p>
          )}
          {address && !order.aiub_pickup && (
            <div className="flex flex-wrap gap-x-5">
              <button
                className={action}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(address);
                    setCopy("Copied");
                  } catch {
                    setCopy("Select address to copy");
                  }
                }}
              >
                <Copy size={15} />
                {copy}
              </button>
              <a
                className={action}
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address + ", Bangladesh")}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={16} />
                Maps
              </a>
            </div>
          )}
          {order.note && (
            <p className="mt-2 whitespace-pre-wrap rounded-xl bg-amber-50 p-3 text-amber-950">
              <strong className="block">Instructions</strong>
              {order.note}
            </p>
          )}
        </section>
        <section className="py-4">
          <h3 className="mb-3 font-semibold text-zinc-900">Items to prepare</h3>
          <ul className="space-y-3">
            {order.order_items?.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                {item.image && (
                  <Image
                    src={item.image}
                    alt=""
                    width={44}
                    height={56}
                    className="h-14 w-11 rounded-lg object-cover"
                  />
                )}
                <div className="flex-1">
                  <p className="font-medium text-zinc-900">
                    {item.quantity} × {item.product_name}
                  </p>
                  <p className="text-zinc-600">
                    {item.color}
                    {item.quantity > 1 && ` · ${money(Number(item.price))} each`}
                  </p>
                </div>
                <span>{money(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          {order.note_card_message && (
            <p className="mt-3 whitespace-pre-wrap rounded-xl bg-purple-50 p-3">
              <strong className="block">VIP note card</strong>
              {order.note_card_message}
            </p>
          )}
        </section>
        <details>
          <summary className={summary}>
            <span>
              {onHold(order.aiub_state)?"Provisional total":due ? "Balance due" : "Order total"}
              <span className="block text-sm font-normal capitalize text-zinc-600">
                {order.aiub_pickup?"Cash at pickup":order.payment_method === "cod" ? "Cash on delivery" : order.payment_method} ·{" "}
                {order.payment_status}
              </span>
            </span>
            <span className="ml-auto text-lg">{money(due || total)}</span>
            {chevron}
          </summary>
          <dl className="space-y-2 pb-4 tabular-nums">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{money(Number(order.subtotal))}</dd>
            </div>
            {order.aiub_discount>0 && <div className="flex justify-between"><dt>AIUBian Offer</dt><dd>−{money(Number(order.aiub_discount))}</dd></div>}
            {order.vip_discount > 0 && (
              <div className="flex justify-between">
                <dt>VIP discount</dt>
                <dd>−{money(Number(order.vip_discount))}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Delivery</dt>
              <dd>{money(Number(order.shipping))}</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-2">
              <dt>Total</dt>
              <dd>{money(total)}</dd>
            </div>
            <div className="flex justify-between font-semibold">
              <dt>{onHold(order.aiub_state)?"On hold":"Balance due"}</dt>
              <dd>{money(due)}</dd>
            </div>
          </dl>
        </details>
        <details>
          <summary className={summary}>
            {hasRecipient ? "Ordered by " + name : "Customer & order details"}
            {chevron}
          </summary>
          {hasRecipient && <Contact name={name} phone={order.phone} />}
          <a className={action} href={`mailto:${order.email}`}>
            {order.email}
          </a>
          <p>
            Placed{" "}
            {new Date(order.created_at).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Dhaka",
            })}{" "}
            (Dhaka)
          </p>
        </details>
      </div>
    </dialog>
  );
}
