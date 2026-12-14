import { VIP_BKASH } from "@/config/vip";

export function membershipPaymentSettings() {
  return /^(?:\+?88)?01[3-9]\d{8}$/.test(VIP_BKASH.number) ? VIP_BKASH : null;
}

export function normalizeTransactionId(value: unknown) {
  if (typeof value !== "string") return null;
  const id = value.trim().toUpperCase();
  return /^[A-Z0-9]{8,30}$/.test(id) ? id : null;
}
