import { compareOrderQueue } from "@/config/vip";

type Delivery = Parameters<typeof compareOrderQueue>[0] & { delivery_date: string | null };
export function deliveryBucket(order: Delivery, today: string) {
  if (["delivered", "cancelled"].includes(order.status.toLowerCase())) return "closed";
  if (!order.delivery_date) return "unscheduled";
  if (order.delivery_date === today) return "today";
  return order.delivery_date < today ? "overdue" : "upcoming";
}
export function compareDelivery(a: Delivery, b: Delivery) {
  return (
    (a.delivery_date ?? "9999").localeCompare(b.delivery_date ?? "9999") ||
    Number(b.vip_member) - Number(a.vip_member) ||
    Date.parse(a.created_at) - Date.parse(b.created_at)
  );
}
export function dhakaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// Earlier orders stored free-form time requests in the same column.
export function eventTimeLabel(value: string | null) {
  if (!value) return "";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return "Requested · " + value;
  const [hour, minute] = value.split(":");
  const h = Number(hour);
  return `${h % 12 || 12}:${minute} ${h < 12 ? "AM" : "PM"}`;
}
