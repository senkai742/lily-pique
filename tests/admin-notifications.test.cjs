const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const crypto = require("node:crypto");
const webpush = require("web-push");
function fixture(code) {
  const tasks = [],
    sent = [],
    deleted = [];
  const keys = webpush.generateVAPIDKeys();
  const device = {
    id: "phone",
    endpoint: "https://fcm.googleapis.com/fcm/send/example",
    keys: {
      p256dh: webpush.generateVAPIDKeys().publicKey,
      auth: crypto.randomBytes(16).toString("base64url"),
    },
    user_id: "owner",
  };
  const deps = {
    "next/server": { after: (fn) => tasks.push(fn) },
    "@/config/site": { siteConfig: { emails: ["owner@example.com"] } },
    "web-push": {
      sendNotification: async (sub, body, opts) => {
        const request = webpush.generateRequestDetails(sub, body, opts);
        assert.ok(request.body.length);
        sent.push(JSON.parse(body));
        if (code) throw { statusCode: code };
      },
    },
    "@/lib/order-database": {
      orderDatabase: () => ({
        from: (table) => ({
          select() {
            return table === "admin_users"
              ? { data: [{ user_id: "owner" }] }
              : table === "admin_notifications"
                ? { data: [{ id: "alert", user_id: "owner" }] }
                : this;
          },
          upsert() {
            return this;
          },
          in() {
            return { data: [device, { ...device, id: "tablet" }] };
          },
          delete() {
            return this;
          },
          eq(_, id) {
            deleted.push(id);
          },
        }),
      }),
    },
  };
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync("lib/admin-alerts.ts", "utf8"), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText,
    {
      require: (name) => deps[name],
      exports,
      URL,
      process: { env: { VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey } },
    },
  );
  return { tasks, sent, deleted, device, ...exports };
}
test("admin push encrypts for both devices without customer details", async () => {
  const f = fixture();
  f.notifyAdmins("order", "private-order-id");
  await f.tasks[0]();
  assert.equal(f.sent.length, 2);
  assert.equal(f.sent[0].url, "/admin/dashboard/notifications?open=alert");
  assert.ok(!JSON.stringify(f.sent).includes("private-order-id"));
  assert.equal(f.validSubscription({ ...f.device, endpoint: "https://example.org" }), false);
});
test("expired push subscriptions are removed, transient failures retained", async () => {
  for (const code of [410, 404, 503]) {
    const f = fixture(code);
    await f.deliverPush(f.device, { title: "test" });
    assert.deepEqual(f.deleted, code === 503 ? [] : ["phone"]);
  }
});
test("service worker displays and opens an admin alert with no site tabs open", async () => {
  const listeners = {};
  let displayed, opened, pending;
  const self = {
    location: { origin: "https://www.lilypique.com" },
    addEventListener: (name, fn) => (listeners[name] = fn),
    registration: {
      showNotification: async (title, opts) => {
        displayed = opts;
      },
    },
    clients: {
      matchAll: async () => [],
      openWindow: async (url) => {
        opened = url;
      },
    },
  };
  vm.runInNewContext(fs.readFileSync("public/admin-sw.js", "utf8"), { self, URL });
  const waitUntil = (p) => (pending = p);
  listeners.push({
    data: { json: () => ({ title: "New order", url: "/admin/dashboard/notifications?open=abc" }) },
    waitUntil,
  });
  await pending;
  listeners.notificationclick({ notification: { ...displayed, close() {} }, waitUntil });
  await pending;
  assert.equal(opened, "https://www.lilypique.com/admin/dashboard/notifications?open=abc");
});

test("VIP submissions send one review alert per subscribed device without membership details", async () => {
  const f = fixture();
  f.notifyAdmins("membership", "private-membership-id");
  assert.equal(f.tasks.length, 1);
  await f.tasks[0]();
  assert.equal(f.sent.length, 2);
  for (const alert of f.sent) {
    assert.match(alert.title, /New VIP membership request/);
    assert.match(alert.body, /bKash/);
    assert.equal(alert.url, "/admin/dashboard/notifications?open=alert");
    assert.ok(!JSON.stringify(alert).includes("private-membership-id"));
  }
});
