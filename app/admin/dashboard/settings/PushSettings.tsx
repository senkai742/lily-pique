"use client";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { notificationAction } from "../notifications/client";

function isAppleMobile() {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export default function PushSettings({ publicKey }: { publicKey: string }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [needsInstall, setNeedsInstall] = useState(false);
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    let active = true;
    async function check() {
      if (!window.isSecureContext) {
        throw new Error("Open the secure HTTPS version of this page to enable alerts.");
      }
      if (
        isAppleMobile() &&
        !(navigator as Navigator & { standalone?: boolean }).standalone &&
        !window.matchMedia("(display-mode: standalone)").matches
      ) {
        if (active) setNeedsInstall(true);
        return;
      }
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
        throw new Error(
          isAppleMobile()
            ? "Web notifications require iOS or iPadOS 16.4 or later. Update your device and reopen the Home Screen app."
            : "Web notifications are unavailable here. Try a browser that supports web push.",
        );
      }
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
        throw new Error(
          isAppleMobile()
            ? "Open Settings → Notifications on your device and allow notifications for the LilyPique web app. Then try again."
            : "Allow notifications for this site in your browser settings, then try again.",
        );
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
          ? "The browser couldn’t connect to its push service. Check your connection and notification permissions, then try again."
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
        Get alerts for new orders and VIP membership requests even when the app or tab is closed. Signing out turns off
        alerts on this device.
      </p>
      {needsInstall ? (
        <div role="status" className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700">
          <h3 className="font-semibold text-zinc-900">Enable alerts on iPhone or iPad</h3>
          <p className="mt-1">Requires iOS or iPadOS 16.4 or later.</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>
              Open this page in Safari and tap <strong>Share → Add to Home Screen</strong>.
            </li>
            <li>
              Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.
            </li>
            <li>Open LilyPique from your Home Screen and sign in as an admin.</li>
            <li>
              Go to <strong>Settings → Notifications</strong>, tap <strong>Enable notifications</strong> and
              choose <strong>Allow</strong>.
            </li>
          </ol>
        </div>
      ) : (
        <>
          {supported && (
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
          )}
          <p className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm empty:hidden" role="status">
            {message || (!publicKey ? "Add the VAPID keys and redeploy to enable push." : "")}
          </p>
        </>
      )}
    </section>
  );
}
