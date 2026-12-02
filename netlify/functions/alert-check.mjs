// Kritik uyarı kontrolü (Netlify zamanlanmış fonksiyon, günde 2 kez).
// data.json + en güncel günlük dolar kuruyla Kur Baskısı skorunu hesaplar; seviye değiştiyse,
// ani kur sıçraması varsa veya skor 15+ arttıysa tüm abonelere web bildirimi gönderir.
import { getStore } from "@netlify/blobs";
import webpush from "web-push";
import { VAPID_PUBLIC, SITE } from "../lib/push.mjs";

const RANK = { green: 0, amber: 1, red: 2 };

export default async () => {
  const D = await (await fetch(SITE + "/data.json", { cache: "no-store" })).json();
  try {
    const j = await (await fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/try.min.json")).json();
    const t = j.try, row = [j.date, 1 / t.usd, 1 / t.eur, Math.round(1 / t.btc), 1 / t.xau / 31.1034768], l = D.fx[D.fx.length - 1];
    if (row[0] > l[0]) D.fx.push(row); else if (row[0] === l[0]) D.fx[D.fx.length - 1] = row;
  } catch (e) { console.log("güncel kur alınamadı", e.message); }

  const src = await (await fetch(SITE + "/score.js", { cache: "no-store" })).text();
  const m = { exports: {} };
  new Function("module", "exports", src)(m, m.exports);
  const r = m.exports(D);
  const why = r.why.replaceAll("⁠", "");
  const today = new Date().toISOString().slice(0, 10);

  const state = getStore("push-state");
  const prev = await state.get("last", { type: "json" });
  let msg = null;
  if (prev) {
    const recentJump = prev.jd && (Date.parse(today) - Date.parse(prev.jd)) / 864e5 <= 3;
    if (r.jump && !recentJump) msg = [`🚨 Ani kur sıçraması · ${r.total}/100`, why];
    else if (RANK[r.level.c] > RANK[prev.c]) msg = [r.level.c === "red" ? `🚨 Kur baskısı yükseldi · ${r.total}/100` : `⚠️ Kur baskısı arttı · ${r.total}/100`, `${r.level.t}. ${why}.`];
    else if (RANK[r.level.c] < RANK[prev.c]) msg = [`✅ Kur baskısı azaldı · ${r.total}/100`, `Seviye: ${r.level.t}.`];
    else if (r.total - prev.t >= 15) msg = [`⚠️ Kur baskısı hızla artıyor · ${prev.t} → ${r.total}`, why];
  }
  console.log("skor", r.total, r.level.t, "önceki", prev, "mesaj", msg);

  const priv = process.env.VAPID_PRIVATE_KEY;
  if (msg && priv) {
    webpush.setVapidDetails(SITE, VAPID_PUBLIC, priv);
    const subs = getStore("push-subs");
    const { blobs } = await subs.list();
    let ok = 0, gone = 0;
    for (const b of blobs) {
      const s = await subs.get(b.key, { type: "json" });
      if (!s) continue;
      try { await webpush.sendNotification(s, JSON.stringify({ title: msg[0], body: msg[1], url: SITE + "/" }), { TTL: 86400 }); ok++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { await subs.delete(b.key); gone++; } }
    }
    console.log("gönderildi", ok, "silinen", gone);
  }
  const keepLevelForRun = !prev || msg || prev.c !== r.level.c;
  await state.setJSON("last", {
    t: keepLevelForRun ? r.total : prev.t, c: r.level.c, d: today,
    jd: r.jump ? today : (prev && prev.jd) || "" });
};

export const config = { schedule: "7 6,17 * * *" };
