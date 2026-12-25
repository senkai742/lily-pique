"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { notificationAction } from "./client";
type Alert = { id: string; kind: string; resource_id: string; created_at: string; read_at: string | null };
export default function Inbox({ open, items }: { open?: string; items: Alert[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const read = useCallback(
    async (id?: string) => {
      try {
        const result = await notificationAction(id ? "read" : "all", null, id);
        window.dispatchEvent(new Event("inbox-read"));
        if (result.href) router.replace(result.href);
        else router.refresh();
      } catch {
        setError("Unable to update notifications. Try again.");
      }
    },
    [router],
  );
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => void read(open), 0);
    return () => window.clearTimeout(timer);
  }, [open, read]);
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!items.length ? (
        <p>New orders and VIP membership requests will appear here.</p>
      ) : (
        <>
          <button onClick={() => read()} className="mb-3 block text-sm font-medium underline">
            Mark all as read
          </button>
          <ul className="divide-y overflow-hidden rounded-xl border border-zinc-200 bg-white">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => read(item.id)}
                  className={`block w-full p-4 text-left hover:bg-zinc-100 ${item.read_at ? "" : "bg-purple-50 font-semibold"}`}
                >
                  {item.kind === "order" ? "New order" : "New VIP membership request"} · #
                  {item.resource_id.slice(0, 8).toUpperCase()}
                  {!item.read_at && <span className="ml-2 text-xs text-purple-800">Unread</span>}
                  <span className="mt-1 block text-xs font-normal text-zinc-600">
                    {new Date(item.created_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} · Dhaka
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
