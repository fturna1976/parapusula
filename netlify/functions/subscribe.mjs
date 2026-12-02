// Bildirim aboneliği: tarayıcının push aboneliğini Netlify Blobs'ta saklar ve hoş geldin bildirimi yollar.
import { getStore } from "@netlify/blobs";
import webpush from "web-push";
import crypto from "node:crypto";
import { VAPID_PUBLIC, SITE } from "../lib/push.mjs";

export default async (req) => {
  if (req.method !== "POST" && req.method !== "DELETE") return new Response("", { status: 405 });
  let sub;
  try { sub = await req.json(); } catch { return new Response("bad", { status: 400 }); }
  if (!sub || typeof sub.endpoint !== "string" || !sub.endpoint.startsWith("https://") || sub.endpoint.length > 1000 ||
      !sub.keys || typeof sub.keys.p256dh !== "string" || typeof sub.keys.auth !== "string" || sub.keys.p256dh.length > 200 || sub.keys.auth.length > 100)
    return new Response("bad", { status: 400 });
  const store = getStore("push-subs");
  const id = crypto.createHash("sha256").update(sub.endpoint).digest("hex");
  if (req.method === "DELETE") { await store.delete(id); return Response.json({ ok: true }); }
  const clean = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } };
  await store.setJSON(id, { ...clean, t: new Date().toISOString() });
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (priv) {
    try {
      webpush.setVapidDetails(SITE, VAPID_PUBLIC, priv);
      await webpush.sendNotification(clean, JSON.stringify({
        title: "✅ ParaPusula bildirimleri açık",
        body: "Kur baskısı seviye değiştirdiğinde veya ani kur sıçramasında haber vereceğiz.", url: SITE + "/" }), { TTL: 3600 });
    } catch (e) { console.log("hoş geldin bildirimi gönderilemedi", e.statusCode || e.message); }
  }
  return Response.json({ ok: true });
};

export const config = { path: "/api/subscribe" };
