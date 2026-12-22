export const offerLabels = {
  pending: "Verification pending",
  photo: "New photo needed",
  approved: "Verified",
  rejected: "Awaiting customer decision",
  regular: "Regular pricing accepted",
  cancelled: "Cancelled",
};
export type OfferState = keyof typeof offerLabels;
export function onHold(state?: OfferState | null) {
  return state === "pending" || state === "photo" || state === "rejected";
}
export const cardLimit = 3 * 1024 * 1024;
export const aiubDiscount = (subtotal: number, vip: boolean) => (vip ? 0 : Math.round(subtotal * 10) / 100);
