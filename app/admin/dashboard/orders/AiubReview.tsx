import { useState } from "react";
import { offerLabels, onHold } from "@/config/aiub";
import type { Order } from "./OrdersTable";

const button =
  "min-h-11 rounded-lg border border-purple-200 bg-white px-3 text-sm font-medium disabled:opacity-50";
export default function AiubReview({
  order,
  update,
}: {
  order: Order;
  update: (patch: Partial<Order>) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState<{ photo: string; number: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");
  const state = order.aiub_state;
  if (!state) return null;
  async function review(action: string) {
    if (busy) return;
    if (action === "cancel" && !confirm("Cancel the entire order?")) return;
    if (
      action === "reject" &&
      !confirm(
        "Reject the AIUBian Offer and ask the customer to review the revised price? The order stays on hold.",
      )
    )
      return;
    if (action === "photo" && !confirm("Delete the current photo and request a replacement?")) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/aiub/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: order.id, revision: order.aiub_changed_at, action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || "Couldn’t review this order. Try again.");
      if (action === "view") {
        setCard(data);
        return;
      }
      setCard(null);
      setLink(data.token ? location.origin + "/aiub/respond#" + data.token : "");
      setNotice(
        data.token
          ? data.emailConfigured
            ? "Email queued. Share the private link only with the buyer if needed."
            : "Email unavailable. Send this private link directly to the buyer."
          : "",
      );
      update(data.order);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Review failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 py-4">
      <div className="rounded-xl bg-purple-50 p-3 text-purple-950">
        <p className="font-semibold">AIUBian Offer · {offerLabels[state]}</p>
        {order.aiub_pickup && <p>AIUB pickup · Check the original ID at handover.</p>}
        {onHold(state) && <p>Processing on hold</p>}
      </div>
      {card && (
        <div>
          <p className="mb-2 font-medium">AIUB ID · {card.number}</p>
          {/* Private response stays in memory. Never send ID photos through the image optimizer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={"data:image/jpeg;base64," + card.photo}
            alt="Submitted AIUB ID card"
            className="w-full rounded-xl"
          />
          <p className="mt-2">
            Check all four corners, the photo, name, ID number and current student status.
          </p>
        </div>
      )}
      {onHold(state) && (
        <div className="flex flex-wrap gap-2">
          {state === "pending" && (
            <>
              <button
                disabled={busy}
                className={button}
                onClick={() => (card ? setCard(null) : review("view"))}
              >
                {card ? "Hide ID" : "View ID card"}
              </button>
              {card && (
                <button
                  disabled={busy}
                  className={button + " text-emerald-800"}
                  onClick={() => review("approve")}
                >
                  Approve
                </button>
              )}
            </>
          )}
          {state !== "pending" && (
            <button className={button} disabled={busy} onClick={() => review("resend")}>
              Send new link
            </button>
          )}
          {state === "pending" && (
            <button className={button} disabled={busy} onClick={() => review("photo")}>
              Request new photo
            </button>
          )}
          {state !== "rejected" && (
            <button className={button} disabled={busy} onClick={() => review("reject")}>
              Reject offer
            </button>
          )}
          <button className={button + " text-red-700"} disabled={busy} onClick={() => review("cancel")}>
            Cancel order
          </button>
        </div>
      )}
      <p role="status">{busy ? "Please wait…" : notice}</p>
      {link && (
        <button
          className={button}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setNotice("Private link copied.");
            } catch {
              prompt("Copy this private link", link);
            }
          }}
        >
          Copy private link
        </button>
      )}
    </section>
  );
}
