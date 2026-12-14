"use client";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { notificationAction } from "../notifications/client";

export default function PushSettings({ publicKey }: { publicKey: string }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    let active = true;
    async function check() {
      if (!(
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window &&
        window.isSecureContext
      ))
        throw new Error("Open this page in Chrome over HTTPS to enable notifications.");
      const reg = await navigator.serviceWorker.getRegistration("/admin/");
      const sub = await reg?.pushManager.getSubscription();
      const status = sub ? await notificationAction("status", sub) : null;
      if (active) {
        setSupported(true);
        setEnabled(!!status?.enabled);
      }
    }
    check()
      .catch((e) => {
        if (active) setMessage(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function update(action: "enable" | "disable" | "test") {
    setBusy(true);
    setMessage("");
    try {
      if (action === "enable" && (await Notification.requestPermission()) !== "granted")
        throw new Error("Allow notifications for this site in Chrome settings, then try again.");
      await navigator.serviceWorker.register("/admin-sw.js", { scope: "/admin/" });
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (action === "disable") {
        await notificationAction("disable");
        setEnabled(false);
        await sub?.unsubscribe();
        return;
      }
      if (action === "enable") {
        const key = Uint8Array.from(atob(publicKey.replaceAll("-", "+").replaceAll("_", "/") + "="), (c) =>
          c.charCodeAt(0),
        );
        if (
          sub &&
          String(new Uint8Array(sub.options.applicationServerKey ?? new ArrayBuffer(0))) !== String(key)
        ) {
          await sub.unsubscribe();
          sub = null;
        }
        sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      }
      if (!sub) throw new Error("Please enable notifications again.");
      const status = await notificationAction(action, sub);
      setEnabled(!!status.enabled);
      setMessage(
        action === "test"
          ? "Test sent. Check the notification tray on this device."
          : "Notifications enabled.",
      );
    } catch (e) {
      const reason = e instanceof Error ? e.message : "";
      setMessage(
        /push service error/i.test(reason)
          ? "The browser couldn’t connect to its push service. Check browser notification settings and retry, or use Chrome on Android."
          : reason || "Couldn’t update notifications.",
      );
    } finally {
      setBusy(false);
    }
  }
  const button = "rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50";
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Bell size={19} /> Device notifications
      </h2>
      <p className="my-3 text-sm text-zinc-600">
        Get alerts for new orders and VIP payments even when this tab is closed. Signing out turns off alerts
        on this device.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          className={button}
          disabled={busy || !supported || (!publicKey && !enabled)}
          onClick={() => update(enabled ? "disable" : "enable")}
        >
          {busy ? "Checking…" : enabled ? "Disable notifications" : "Enable notifications"}
        </button>
        {enabled && (
          <button
            disabled={busy}
            className="rounded-xl border px-4 py-3 text-sm"
            onClick={() => update("test")}
          >
            Send test notification
          </button>
        )}
      </div>
      <p className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm empty:hidden" role="status">
        {message || (!publicKey ? "Add the VAPID keys and redeploy to enable push." : "")}
      </p>
    </section>
  );
}
