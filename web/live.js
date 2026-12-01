/* Live pieces shared by the home and opening pages: the feed of draws and the
   moving shelf of works. Needs config.js, keccak.js, chain.js. */
(() => {
  const C = window.AMPHORA, CH = window.CH, G = ['VII', 'X', 'Ω'];
  const fmt = (n) => { const s = n.toFixed(4).replace(/0+$/, ''); return (s.split('.')[1] || '').length < 2 ? n.toFixed(2) : s; };
  const ago = (t) => { const s = Math.max(0, Math.floor(Date.now() / 1000) - t); return s < 50 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };
  const slab = (w, cls, size) => `<span class="slab"><img class="art" src="img/works/${size || 't'}/${w.id}.webp" alt="" decoding="async"><img class="case" src="img/frame-${C.classes[cls].name.toLowerCase()}.webp" alt=""></span>`;

  /* feed(el, { n, onTotal }): the latest draws, refreshed while the page is visible. New rows slide in. */
  function feed(el, opt) {
    const n = (opt && opt.n) || 10, seen = new Set(); let first = true, timer = null;
    async function row(d) {
      const mine = CH.account && d.user.toLowerCase() === CH.account.toLowerCase(), who = mine ? 'You' : d.user.slice(0, 6) + '…' + d.user.slice(-4);
      if (!d.settled) return `<li class="f-row pending" data-id="${d.id}"><span class="f-thumb"><img src="img/slab-back.webp" alt=""></span><span class="f-main"><b>Sealed</b><i>settling</i></span><span class="f-who">${who}</span><span class="f-when" data-t="${d.openedAt}">${ago(d.openedAt)}</span><span class="f-mark"></span></li>`;
      if (!d.certificateId) return `<li class="f-row" data-id="${d.id}"><span class="f-thumb"><img src="img/slab-back.webp" alt=""></span><span class="f-main"><b>Refunded</b><i>box price returned</i></span><span class="f-who">${who}</span><span class="f-when" data-t="${d.openedAt}">${ago(d.openedAt)}</span><span class="f-mark"></span></li>`;
      const cls = d.tier - 1, k = C.classes[cls] || C.classes[0], w = await CH.workFor(d.artworkId);
      return `<li class="f-row c${cls}${mine ? ' mine' : ''}" data-id="${d.id}"><span class="f-thumb">${w ? slab(w, cls) : `<img src="img/slab-${k.name.toLowerCase()}.webp" alt="">`}</span>` +
        `<span class="f-main"><b>${w ? w.title : 'Work ' + d.artworkId}</b><i>${k.name} ${G[cls]} · draw ${d.id}</i></span><span class="f-who">${who}</span><span class="f-when" data-t="${d.openedAt}">${ago(d.openedAt)}</span><span class="f-mark">${fmt(C.boxPriceHype * k.markX)} HYPE</span></li>`;
    }
    async function tick() {
      try {
        const r = await CH.recent(n); if (opt && opt.onTotal) opt.onTotal(r.total);
        if (!r.draws.length) { el.innerHTML = `<li class="f-empty">${CH.live ? 'No boxes opened yet. The first draw will appear here.' : 'Draws appear here, as they happen, once the amphora opens.'}</li>`; return; }
        // a row is redrawn when its draw settles, so key on id and state
        const key = (d) => d.id + (d.settled ? 's' : 'p'), html = [];
        for (const d of r.draws) html.push([key(d), await row(d)]);
        el.innerHTML = html.map(([k, h]) => seen.has(k) || first ? h : h.replace('class="f-row', 'class="f-row new')).join('');
        html.forEach(([k]) => seen.add(k)); first = false;
      } catch (e) { if (first) el.innerHTML = '<li class="f-empty">The network did not answer. Trying again shortly.</li>'; }
    }
    const start = () => { if (!timer) { tick(); timer = setInterval(tick, CH.preview ? 4000 : 9000); } }, stop = () => { clearInterval(timer); timer = null; };
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    setInterval(() => el.querySelectorAll('[data-t]').forEach((x) => { x.textContent = ago(Number(x.dataset.t)); }), 20000);
    start(); return { refresh: tick };
  }

  /* marquee(el): two rows of slabs drifting in opposite directions, a different sample each visit. */
  async function marquee(el, rows) {
    const all = await CH.works(), pick = (cls, n) => { const p = all.filter((w) => w.cls === cls); const out = []; while (out.length < n && p.length) out.push(p.splice(Math.floor(Math.random() * p.length), 1)[0]); return out; };
    const mix = (n) => { const a = [...pick(2, 3), ...pick(1, 4), ...pick(0, n - 7)]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    el.innerHTML = Array.from({ length: rows || 2 }, (_, r) => { const items = mix(16).map((w) => `<a class="m-item c${w.cls}" href="${CH.link('collection.html')}" title="${w.title}">${slab(w, w.cls)}<span>${w.title}</span></a>`).join('');
      return `<div class="m-row${r % 2 ? ' rev' : ''}"><div class="m-track">${items}${items}</div></div>`; }).join('');
  }

  /* count(el, to): a number that runs up to its value when first seen. */
  function count(el, to, dec) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, show = (v) => { el.textContent = dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en'); };
    const from = Number(el.dataset.v || 0); el.dataset.v = to; if (still || from === to) return show(to);
    const t0 = performance.now(), run = (t) => { const p = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - p, 3); show(from + (to - from) * e); if (p < 1) requestAnimationFrame(run); }; requestAnimationFrame(run);
  }
  window.LIVE = { feed, marquee, count, slab, fmt };
})();
