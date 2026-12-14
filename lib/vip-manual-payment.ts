export function membershipPaymentSettings() {
  const number = process.env.VIP_BKASH_NUMBER?.trim() ?? "";
  const action = process.env.VIP_BKASH_ACTION;
  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(number) || (action !== "send_money" && action !== "payment")) return null;
  return { number, action: action === "send_money" ? "Send Money" : "Payment" };
}

export function normalizeTransactionId(value: unknown) {
  if (typeof value !== "string") return null;
  const id = value.trim().toUpperCase();
  return /^[A-Z0-9]{8,30}$/.test(id) ? id : null;
}
