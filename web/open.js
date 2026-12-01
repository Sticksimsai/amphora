/* The opening page: the amphora waits, you break the seal, a fragment rises. */
(async () => {
  await window.CH.ready;
  const C = window.AMPHORA, CH = window.CH, $ = (i) => document.getElementById(i), G = ['VII', 'X', 'Ω'];
  const fmt = (n) => { const s = n.toFixed(4).replace(/0+$/, ''); return (s.split('.')[1] || '').length < 2 ? n.toFixed(2) : s; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const vault = $('vault'), idle = $('v-idle'), film = $('v-open'), btn = $('draw'), say = (h) => { $('status').innerHTML = h; };
  const errText = (e) => e.code === 4001 ? 'Cancelled. Nothing was sent.' : /WrongPayment/.test(e.message || '') ? 'The box price changed. Try again.' : (e.message || 'That did not go through.');
  const box = () => C.boxPriceHype, state = (s) => { vault.dataset.state = s; document.body.classList.toggle('locked', s !== 'idle'); if (s !== 'idle') scrollTo(0, 0); };
  let priceWei = null, busy = false;

  $('o-price').textContent = fmt(box());
  C.classes.forEach((k, i) => {
    $('o-c' + i).textContent = k.stocked === false ? 'Not stocked' : k.ppm > 5e5 ? (k.ppm / 1e4).toFixed(1) + '% of boxes' : '1 in ' + Math.round(1e6 / k.ppm).toLocaleString('en') + ' boxes';
    $('o-m' + i).textContent = 'worth ' + fmt(box() * k.markX) + ' HYPE';
    $('o-c' + i).parentElement.style.setProperty('--w', Math.max(2, Math.sqrt(k.ppm / 1e6) * 100).toFixed(1) + '%');
  });
  const step = (n) => document.querySelectorAll('#v-steps li').forEach((li) => { const s = Number(li.dataset.step); li.className = s < n ? 'done' : s === n ? 'now' : ''; });
  step(1);

  // The two films: a loop while it waits, and the seal breaking. Either can fail; the still remains.
  if (!still) {
    idle.src = 'img/amphora-idle.mp4'; idle.addEventListener('canplay', () => { idle.play().then(() => idle.classList.add('on')).catch(() => {}); }, { once: true });
    film.src = 'img/amphora-open.mp4';
  }
  const playOpening = () => new Promise((res) => {
    if (still || film.readyState < 2) { vault.classList.add('glow'); return setTimeout(res, still ? 0 : 1600); }
    film.currentTime = 0; film.classList.add('on'); film.onended = res; film.play().catch(res); setTimeout(res, 9000);
    // the film ends in a haze of light; the page's own light takes over for its last second
    film.ontimeupdate = () => { if (film.duration && film.currentTime > film.duration - 1.1) { vault.classList.add('glow'); film.ontimeupdate = null; } };
  });

  // ── sparks for the rare ones ───────────────────────────────────────────
  const cv = $('v-sparks'), g = cv.getContext('2d'); let parts = [];
  function sparks(n, tint) {
    if (still) return; const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d;
    const cx = cv.width / 2, cy = cv.height * 0.46;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (2 + Math.random() * 9) * d; parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2 * d, life: 1, r: (0.8 + Math.random() * 2) * d, tint }); }
    if (parts.length === n) requestAnimationFrame(tick);
  }
  function tick() {
    g.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter((p) => p.life > 0);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.vx *= 0.985; p.life -= 0.012; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fillStyle = `rgba(${p.tint},${Math.max(0, p.life).toFixed(2)})`; g.fill(); }
    if (parts.length) requestAnimationFrame(tick);
  }

  // ── wallet and price ───────────────────────────────────────────────────
  async function refresh() {
    if (!CH.account) return;
    const bal = await CH.balance(); $('wallet').textContent = CH.account.slice(0, 6) + '…' + CH.account.slice(-4);
    const m = await CH.machine(); priceWei = m.priceWei; $('o-price').textContent = fmt(CH.hype(priceWei));
    if (!m.active) { btn.disabled = true; btn.textContent = 'Closed'; say('The amphora is closed for the moment.'); return; }
    if (bal < priceWei + 10n ** 15n) { step(2); btn.disabled = false; btn.textContent = 'Get HYPE on Elysium'; btn.onclick = () => open(C.bridge, '_blank', 'noopener'); say(`${fmt(CH.hype(bal))} HYPE here. A box needs ${fmt(CH.hype(priceWei))} plus gas.`); return; }
    const n = Number((bal - 10n ** 15n) / priceWei);
    btn.disabled = false; btn.textContent = `Break the seal · ${fmt(CH.hype(priceWei))} HYPE`; btn.onclick = buy; step(2);
    if (!busy) say(`<b>${CH.hype(bal).toFixed(2)} HYPE</b> in your wallet, enough for ${n} ${n === 1 ? 'box' : 'boxes'}.`);
  }
  async function connect() { try { await CH.connect(); await refresh(); resume(); } catch (e) { say(errText(e)); } }

  // ── one draw, start to finish ──────────────────────────────────────────
  async function buy() {
    if (busy) return; busy = true;
    try {
      btn.disabled = true; await refresh(); btn.disabled = true;      // re-read the price: exact amount or it reverts
      say('Confirm in your wallet. One transaction, nothing to approve first.');
      const d = await CH.openBox(priceWei);
      await run(d.id, true);
    } catch (e) { reset(); say(errText(e)); }
    finally { busy = false; refresh().catch(() => {}); }
  }
  async function run(id, withFilm) {
    state('opening'); $('v-wait').hidden = false; $('w-refund').hidden = true; $('w-eyebrow').textContent = 'The seal is broken'; $('w-note').textContent = 'Settling your draw.';
    const [d] = await Promise.all([settled(id), withFilm ? playOpening() : null]);
    if (!d) return;                                  // refunded, or left waiting with the refund button
    await reveal(d);
  }
  async function settled(id) {
    for (;;) {
      const d = await CH.draw(id);
      if (d.settled && d.certificateId) return d;
      if (d.settled) { reset(); say(`Draw ${id} was refunded.`); return null; }
      const left = d.openedAt + CH.DEADLINE - Math.floor(Date.now() / 1000);
      if (left <= 0) {
        $('w-eyebrow').textContent = 'Not settled'; $('w-note').textContent = 'This draw was not settled within ten minutes. The contract will return the full box price to you now.';
        const rb = $('w-refund'); rb.hidden = false; rb.disabled = false; rb.textContent = `Refund ${fmt(CH.hype(d.pricePaid))} HYPE`;
        rb.onclick = async () => { try { rb.disabled = true; rb.textContent = 'Confirm in your wallet'; await CH.refund(id); reset(); say(`Refunded. ${fmt(CH.hype(d.pricePaid))} HYPE is back in your wallet.`); refresh(); } catch (e) { rb.disabled = false; rb.textContent = 'Try the refund again'; $('w-note').textContent = errText(e); } };
        return null;
      }
      if (left < CH.DEADLINE - 20) $('w-note').textContent = `Still settling. If it is not done in ${Math.ceil(left / 60)} min you can take the full box price back here.`;
      await sleep(1500);
    }
  }
  async function reveal(d) {
    const k = C.classes[d.tier - 1] || C.classes[0], w = await CH.workFor(d.artworkId), mark = box() * k.markX, card = $('o-card');
    $('o-case').src = `img/frame-${k.name.toLowerCase()}.webp`;
    const art = $('o-art'); art.src = w ? `img/works/m/${w.id}.webp` : 'img/card-back.jpg'; await Promise.race([art.decode ? art.decode().catch(() => {}) : null, sleep(1500)]);
    $('o-eyebrow').textContent = `You drew · ${k.name} ${G[d.tier - 1]}`; $('o-title').textContent = w ? w.title : `Work ${d.artworkId}`;
    $('o-facts').innerHTML = [['Mark', `${fmt(mark)} HYPE`], ['Ferryman pays', `${fmt(mark * C.deskRate)} HYPE`], ['Edition', `of ${k.edition}`], ['Draw', `No. ${d.id}`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('o-verify').href = CH.link(`verify.html?draw=${d.id}`); $('o-sherds').href = CH.link('sherds.html');
    card.className = 'flip sealed'; vault.classList.toggle('won', k.stars > 0);
    $('v-wait').hidden = true; $('v-risen').hidden = false; state('flash'); await sleep(still ? 0 : 60);
    state('risen'); film.classList.remove('on'); vault.classList.remove('glow');           // the light fades and the card is there, sealed
    await sleep(still ? 0 : 1100); card.classList.add('shake'); await sleep(still ? 0 : 560);
    card.classList.remove('shake', 'sealed'); card.classList.add('was');                    // it turns
    dispatchEvent(new Event('amphora:drawn'));
    if (k.stars) sparks(k.stars === 2 ? 220 : 90, k.stars === 2 ? '200,246,231' : '236,222,196');
    say('');
  }
  function reset() { state('idle'); $('v-wait').hidden = true; $('v-risen').hidden = true; film.classList.remove('on'); film.pause(); vault.classList.remove('glow', 'won'); }
  $('o-again').onclick = () => { reset(); buy(); };
  $('o-close').onclick = () => { reset(); refresh().catch(() => {}); };

  // A draw left unsettled by a closed tab is picked up again, without the film.
  async function resume() {
    if (!CH.live || busy) return;
    for (const r of CH.mine().slice(0, 3)) { const d = await CH.draw(r.id).catch(() => null); if (d && d.exists && !d.settled && d.user.toLowerCase() === CH.account.toLowerCase()) { busy = true; try { await run(r.id, false); } finally { busy = false; } return; } }
  }
  // ── below the vault: what is inside, who is drawing, what a box costs ───
  const L = window.LIVE, works = await CH.works(), per = C.classes.map((k, i) => works.filter((w) => w.cls === i).length);
  let ev = 0; C.classes.forEach((k) => { ev += box() * k.markX * k.ppm / 1e6; });
  const odds = (k) => k.stocked === false ? 'Not stocked' : k.ppm > 5e5 ? (k.ppm / 1e4).toFixed(2) + '%' : '1 in ' + Math.round(1e6 / k.ppm).toLocaleString('en');
  const face = (cls) => { const p = works.filter((w) => w.cls === cls); return p[Math.floor(Math.random() * p.length)]; };
  $('o-classes').innerHTML = C.classes.map((k, i) => { const w = face(i), mark = box() * k.markX;
    return `<article class="class-card c${i} ease-in"><div class="cc-slab" data-tilt="12" data-cls="${i}">${L.slab(w, i, 'm')}<i class="glare"></i></div>` +
      `<div class="cc-body"><p class="eyebrow">Grade ${G[i]}</p><h3>${k.name}</h3><p class="cc-odds">${odds(k)}</p>` +
      `<dl><div><dt>Mark</dt><dd>${fmt(mark)} HYPE</dd></div><div><dt>Ferryman pays</dt><dd>${fmt(mark * C.deskRate)} HYPE</dd></div><div><dt>Works</dt><dd>${per[i]}</dd></div><div><dt>Edition each</dt><dd>${k.edition}</dd></div><div class="cc-stock" hidden><dt>Stocked value</dt><dd></dd></div></dl>` +
      `<i class="cc-bar" style="--w:${Math.max(3, Math.sqrt(k.ppm / 1e6) * 100).toFixed(1)}%"></i></div></article>`; }).join('');
  // each class card shows a different work every few seconds
  if (!still) setInterval(() => { const i = Math.floor(Math.random() * C.classes.length), el = document.querySelector(`.cc-slab[data-cls="${i}"] .art`), w = face(i); if (!el || document.hidden) return; el.classList.add('swap'); setTimeout(() => { el.src = `img/works/m/${w.id}.webp`; el.classList.remove('swap'); }, 380); }, 3200);
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { threshold: 0.15 });
  document.querySelectorAll('.class-card, .o-sec .head, .ticket, .feed').forEach((e) => { e.classList.add('ease-in'); io.observe(e); });
  $('b-price').textContent = $('t-price').textContent = fmt(box()); $('b-ev').textContent = $('t-ev').textContent = fmt(ev); $('b-rate').textContent = Math.round(C.deskRate * 100);
  const marks = C.classes.map((k) => box() * k.markX); $('t-low').textContent = fmt(Math.min(...marks)); $('t-high').textContent = fmt(Math.max(...marks)); $('t-floor').textContent = fmt(Math.min(...marks) * C.deskRate);
  $('m-count').textContent = works.length; L.marquee($('o-marquee'));
  $('f-note').textContent = CH.preview ? 'These are simulated: this is the preview.' : CH.live ? '' : 'Nothing has been opened yet.';
  const feed = L.feed($('o-feed'), { n: 9, onTotal: (t) => { L.count($('b-opened'), t); CH.issued().then((n) => L.count($('b-issued'), n)).catch(() => {}); } });
  CH.stock().then((s) => s.forEach((v, i) => { if (v === null) return; const el = document.querySelectorAll('.cc-stock')[i]; el.hidden = false; el.querySelector('dd').textContent = v > 0 ? fmt(v) + ' HYPE' : 'None'; })).catch(() => {});
  $('t-go').onclick = () => { scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); setTimeout(() => btn.click(), still ? 0 : 500); };
  window.addEventListener('amphora:drawn', () => feed.refresh());

  state('idle'); $('wallet').onclick = connect;
  if (CH.live) { btn.disabled = false; btn.textContent = 'Connect a wallet'; btn.onclick = connect; if (CH.preview) connect(); }
  else say('Not open yet. <a href="open.html?preview">Walk through a draw on a simulated chain</a>.');
})();
