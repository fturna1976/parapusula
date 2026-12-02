/* ParaPusula — Kur Baskısı Göstergesi (0–100)
 * Sinyal yaklaşımı (Kaminsky–Lizondo–Reinhart) esinli, basitleştirilmiş barometre.
 * Tarayıcıda window.ppScore, Node'da module.exports olarak çalışır.
 * Her gösterge 0–100 puan alır; toplam puan ortalamadır.
 */
(function (root) {
  const clip = (x) => Math.max(0, Math.min(100, x));
  const day = (s) => Date.parse(s) / 864e5;
  const last = (a) => a[a.length - 1];
  // a: [[tarih, değer], ...] sıralı; tarihten en az `days` gün önceki son değer
  function back(a, i, days) {
    const t = day(a[i][0]);
    for (let j = i; j >= 0; j--) if (t - day(a[j][0]) >= days) return a[j];
    return null;
  }
  function chg(a, i, days) { const b = back(a, i, days); return b ? a[i][1] / b[1] - 1 : null; }
  // geçmişteki değişimler içinde bugünkü değişimin sırası (0–100)
  function pctRank(a, days, higherIsWorse) {
    const hist = [];
    for (let i = 0; i < a.length; i++) { const c = chg(a, i, days); if (c != null) hist.push(c); }
    const cur = hist[hist.length - 1];
    const worseOrEq = hist.filter((c) => (higherIsWorse ? c <= cur : c >= cur)).length;
    return { cur, score: (100 * worseOrEq) / hist.length };
  }
  const f1 = (x) => x.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f0 = (x) => Math.round(x).toLocaleString('tr-TR');
  const sg = (x) => (x >= 0 ? '+' : '−') + '\u2060%\u2060' + f1(Math.abs(x * 100));

  function ppScore(D) {
    const P = D.pka, items = [];
    const usd = D.fx.map((r) => [r[0], r[1]]);
    const spot = last(usd)[1], cpi = P.cpi12;

    // 1) Kurun hızı: son 30 günlük artışın yıllık hızı, beklenen enflasyonla karşılaştırma
    const c30 = chg(usd, usd.length - 1, 30), ann = (Math.pow(1 + c30, 365 / 30) - 1) * 100;
    items.push({ k: 'kur', n: 'Kurun hızı', date: last(usd)[0], score: clip(30 + (ann - cpi) * 1.5),
      txt: `Dolar son 30 günde ${sg(c30)}. Bu hız yıllık %${f0(ann)} demek; beklenen enflasyon %${f0(cpi)}.` });

    // 2) Piyasanın kur beklentisi (TCMB anketi): beklenen kur artışı – beklenen enflasyon
    const e = (P.usd12 / spot - 1) * 100, gap = e - cpi;
    items.push({ k: 'bek', n: 'Piyasa beklentisi', date: P.date, score: clip(40 + gap * 5),
      txt: `Kurumlar 12 ayda dolarda %${f0(e)} artış, %${f0(cpi)} enflasyon bekliyor. ${gap > 0 ? 'Doların enflasyondan hızlı artması bekleniyor.' : 'Doların enflasyonun gerisinde kalması bekleniyor.'}` });

    // 3) TL'nin faiz tamponu: net mevduat faizinin beklenen enflasyona göre reel getirisi
    const dep = D.dep ? last(D.dep) : [P.date, D.policy[D.policy.length - 1][1]];
    const stp = D.stopaj ? last(D.stopaj)[1] : 0;
    const real = ((1 + (dep[1] / 100) * (1 - stp / 100)) / (1 + cpi / 100) - 1) * 100;
    items.push({ k: 'faiz', n: 'TL faiz tamponu', date: dep[0], score: clip(60 - real * 5),
      txt: `Mevduat %${f1(dep[1])}, vergi sonrası beklenen enflasyonun ${real >= 0 ? f1(real) + ' puan üstünde' : f1(-real) + ' puan altında'}. ${real >= 5 ? 'TL tutmak cazip.' : real >= 0 ? 'Tampon ince.' : 'TL tutmak zararda.'}` });

    // 4) Merkez Bankası rezervi: 4 haftalık değişim, geçmişe göre ne kadar kötü
    if (D.res && D.res.length > 10) {
      const r = pctRank(D.res, 28, false), b = back(D.res, D.res.length - 1, 28), nr = D.nres && last(D.nres);
      items.push({ k: 'rez', n: 'Merkez Bankası rezervi', date: last(D.res)[0], score: r.score,
        txt: `Brüt rezerv 4 haftada ${sg(r.cur)} (${f0(b[1])} → ${f0(last(D.res)[1])} milyar $).${nr ? ` Swap hariç net rezerv ${f1(nr[1])} milyar $ (${nr[0].slice(8, 10)}.${nr[0].slice(5, 7)}).` : ''}` });
    }
    // 5) Dolarizasyon: yerleşiklerin döviz mevduatı, 4 haftalık değişim
    if (D.dth && D.dth.length > 10) {
      const r = pctRank(D.dth, 28, true);
      items.push({ k: 'dth', n: 'Dövize kaçış', date: last(D.dth)[0], score: r.score,
        txt: `Yerleşiklerin döviz mevduatı 4 haftada ${sg(r.cur)} (${f0(last(D.dth)[1])} milyar $). ${r.cur > 0.01 ? 'Halk dövize yöneliyor.' : 'Belirgin bir dövize kaçış yok.'}` });
    }
    // 6) CDS risk primi: seviye (200–450 bp) ve 4 haftalık değişim
    if (D.cds && D.cds.length) {
      const c = last(D.cds), b = back(D.cds, D.cds.length - 1, 25), d4 = b ? c[1] - b[1] : 0;
      items.push({ k: 'cds', n: 'Risk primi (CDS)', date: c[0], score: clip(0.7 * clip(((c[1] - 200) / 250) * 100) + 0.3 * clip((d4 / 80) * 100)),
        txt: `5 yıllık CDS ${f0(c[1])} baz puan${b ? ` (4 haftada ${d4 >= 0 ? '+' : '−'}${f0(Math.abs(d4))})` : ''}. 200 altı düşük, 400 üstü yüksek risk sayılır.` });
    }
    let total = Math.round(items.reduce((a, i) => a + i.score, 0) / items.length);
    // Ani kur sıçraması: dolar 3 günde %5'ten fazla artarsa haftalık veriyi beklemeden kırmızı
    const c3 = chg(usd, usd.length - 1, 3), jump = c3 != null && c3 >= 0.05;
    if (jump) total = Math.max(total, 70);
    items.forEach((i) => { i.score = Math.round(i.score); i.lv = i.score >= 70 ? 'red' : i.score >= 40 ? 'amber' : 'green'; });
    const level = total >= 70 ? { t: 'Yüksek baskı', c: 'red' } : total >= 40 ? { t: 'Dikkat', c: 'amber' } : { t: 'Sakin', c: 'green' };
    const hot = items.filter((i) => i.score >= 50).sort((a, b) => b.score - a.score).slice(0, 2).map((i) => i.n);
    const why = jump ? `Ani kur sıçraması: dolar 3 günde ${sg(c3)}` : hot.length ? 'Öne çıkan: ' + hot.join(', ') : 'Göstergelerin çoğu sakin';
    return { total, level, why, items, jump };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = ppScore; else root.ppScore = ppScore;
})(typeof window !== 'undefined' ? window : globalThis);
