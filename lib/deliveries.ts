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
