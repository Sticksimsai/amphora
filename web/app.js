/* Amphora site. No build step, no dependencies. */
(async () => {
  await window.CH.ready;       // the contract's own price and odds, when there is one
  const C = window.AMPHORA;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => { const s = n.toFixed(4).replace(/0+$/, ''); const d = (s.split('.')[1] || '').length; return d < 2 ? n.toFixed(2) : s; };
  const STAR = '<svg class="star" viewBox="-50 -50 100 100" aria-hidden="true"><path d="M0-49 7-7 49 0 7 7 0 49-7 7-49 0-7-7Z"/></svg>';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GRADE = { Mortal: 'VII', Hero: 'X', Olympian: 'Ω' };
  const slabOf = (name) => `img/slab-${name.toLowerCase()}.webp`;

  let box = C.boxPriceHype, classes = C.classes.map((k) => ({ ...k }));

  // ── the rarities: the published ladder, and what a thousand boxes look like ──
  const odds = (k) => k.ppm === 0 || k.stocked === false ? 'Not stocked' : k.ppm > 5e5 ? (k.ppm / 1e4).toFixed(2) + '%' : '1 in ' + Math.round(1e6 / k.ppm).toLocaleString('en');
  let picked = null;
  function renderLadder() {
    let ev = 0; const top = Math.max(...classes.map((k) => k.ppm), 1);
    $('rows').innerHTML = classes.map((k, i) => {
      const mark = box * k.markX; ev += mark * k.ppm / 1e6;
      // square-root scale, or the rare classes would not show at all
      const w = k.ppm ? Math.max(2, Math.sqrt(k.ppm / top) * 100) : 0;
      return `<tr data-name="${k.name}" tabindex="0" class="${i === classes.length - 1 ? 'top' : ''}${k.name === picked ? ' lit' : ''}"><td>${k.name}${STAR.repeat(k.stars)}</td>` +
        `<td>${k.edition}</td><td class="bar-cell">${odds(k)}<i style="--w:${w.toFixed(1)}%"></i></td><td>${fmt(mark)}</td><td>${fmt(mark * C.deskRate)}</td></tr>`;
    }).join('');
    $('price').textContent = $('price2').textContent = box.toFixed(2);
    $('ev').textContent = fmt(ev);
    $('evp').textContent = $('ret').textContent = Math.round(ev / box * 100);
    $('rate').textContent = Math.round(C.deskRate * 100);
    deal(false);
  }
  // ── a thousand boxes: the average, or a fresh thousand drawn at the real odds ──
  let cells = [];
  function deal(random) {
    const n = classes.map(() => 0); cells = new Array(1000).fill(0);
    if (random) { for (let i = 0; i < 1000; i++) { const c = classes.indexOf(classFor(roll())); cells[i] = c; n[c]++; } }
    else {
      // the expected split, the rare ones scattered where a fixed seed puts them
      classes.forEach((k, c) => { n[c] = Math.round(k.ppm / 1000); });
      let seed = 2311; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let c = classes.length - 1; c > 0; c--) for (let i = 0; i < n[c]; i++) { let p; do { p = Math.floor(rnd() * 1000); } while (cells[p]); cells[p] = c; }
      n[0] = 1000 - n.slice(1).reduce((x, y) => x + y, 0);
    }
    const f = $('field'), cols = innerWidth <= 820 ? 40 : 50;
    f.classList.remove('dealt'); void f.offsetWidth;
    f.innerHTML = cells.map((c, i) => `<i class="d${c}${classes[c].name === picked ? ' on' : ''}" style="--i:${(i % cols) * 14 + Math.floor(i / cols) * 22}ms" data-i="${i}" data-name="${classes[c].name}"></i>`).join('');
    f.classList.add('dealt');
    $('th-title').textContent = random ? 'This thousand, drawn just now' : 'One thousand boxes, on average';
    $('th-avg').hidden = !random; $('thousand').classList.toggle('fresh', random);
    $('field-key').innerHTML = classes.map((k, c) => `<button class="d${c}" data-name="${k.name}"><i></i><b>${n[c]}</b>${k.name}<small>${(n[c] / 10).toFixed(1)}%</small></button>`).join('');
    let marks = 0; classes.forEach((k, c) => { marks += n[c] * box * k.markX; });
    const L = window.LIVE; L.count($('th-spent'), 1000 * box); L.count($('th-marks'), marks); L.count($('th-desk'), marks * C.deskRate);
    const scan = document.querySelector('.th-scan'); scan.classList.remove('go'); void scan.offsetWidth; scan.classList.add('go');
  }
  renderLadder();

  // A uniform roll in [0, 1,000,000), walked down the ladder as the contract walks it.
  function roll() {
    const buf = new Uint32Array(1); let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= 4294000000);   // reject the biased tail
    return v % 1000000;
  }
  function classFor(r) { let acc = 0; for (const k of classes) { acc += k.ppm; if (r < acc) return k; } return classes[0]; }

  // The slab on the stage follows the class you pick; left alone, it turns through all three.
  const demo = $('demo'), stage = $('stage'); let auto = null, turning = false;
  function pick(name, user) {
    const k = classes.find((c) => c.name === name); if (!k || (name === picked && !user)) return;
    if (user) { clearInterval(auto); auto = null; }
    const first = picked === null; picked = name;
    document.querySelectorAll('#rows tr').forEach((x) => x.classList.toggle('lit', x.dataset.name === name));
    document.querySelectorAll('#field i').forEach((x) => x.classList.toggle('on', x.dataset.name === name));
    document.querySelectorAll('#field-key button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.name === name));
    const put = () => {
      $('demo-slab').src = slabOf(k.name);
      $('result').textContent = k.work || k.name; $('result').classList.toggle('hot', k.stars > 0);
      $('seed').textContent = `${k.name} ${GRADE[k.name]} · edition of ${k.edition} · ${odds(k)}`;
      stage.classList.toggle('won', k.stars > 0);
    };
    if (first || still) { put(); return; }
    if (turning) { put(); return; }
    turning = true; demo.classList.add('sealed');                      // turn away, change, turn back
    setTimeout(() => { put(); demo.classList.remove('sealed'); demo.classList.remove('was'); void demo.offsetWidth; demo.classList.add('was'); setTimeout(() => { turning = false; }, 500); }, 420);
  }
  const rowsEl = $('rows');
  rowsEl.addEventListener('pointerover', (e) => { const tr = e.target.closest('tr'); if (tr) pick(tr.dataset.name, true); });
  rowsEl.addEventListener('focusin', (e) => { const tr = e.target.closest('tr'); if (tr) pick(tr.dataset.name, true); });
  rowsEl.addEventListener('click', (e) => { const tr = e.target.closest('tr'); if (tr) pick(tr.dataset.name, true); });
  // Each dot is a box: hovering one says which, and what it held.
  const tip = $('th-tip'), stageEl = document.querySelector('.th-stage');
  $('field').addEventListener('pointerover', (e) => {
    const d = e.target; if (!d.dataset.name) return;
    const k = classes.find((c) => c.name === d.dataset.name), r = d.getBoundingClientRect(), s = stageEl.getBoundingClientRect();
    tip.hidden = false; tip.innerHTML = `Box ${Number(d.dataset.i) + 1} · <b>${k.name} ${GRADE[k.name]}</b> · ${fmt(box * k.markX)} HYPE`; tip.className = 'th-tip c' + classes.indexOf(k);
    tip.style.left = Math.max(70, Math.min(s.width - 70, r.left - s.left + r.width / 2)) + 'px'; tip.style.top = (r.top - s.top) + 'px';
    if (k !== classes[0]) pick(k.name, true);
  });
  $('field').addEventListener('pointerleave', () => { tip.hidden = true; });
  $('field-key').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(b.dataset.name, true); });
  $('th-deal').onclick = () => deal(true); $('th-avg').onclick = () => deal(false);
  pick(classes[classes.length - 1].name);
  if (!still) { let n = classes.length - 1; auto = setInterval(() => { n = (n + 1) % classes.length; pick(classes[n].name); }, 4200); }

  // ── the scene: you carry the light ────────────────────────────────────
  const scene = $('scene'), dark = scene.querySelector('.dark'), wall = scene.querySelector('.wall');
  let lastMove = 0, tx = 70, ty = 40, cx = 70, cy = 40;
  scene.addEventListener('pointermove', (e) => {
    const r = scene.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width * 100; ty = (e.clientY - r.top) / r.height * 100; lastMove = performance.now();
  });
  function light(t) {
    if (performance.now() - lastMove > 2600) {            // nobody holding the torch: let it wander
      tx = 58 + 26 * Math.sin(t / 5200); ty = 36 + 16 * Math.cos(t / 4100);
    }
    cx += (tx - cx) * 0.07; cy += (ty - cy) * 0.07;
    const flick = 1 + 0.035 * Math.sin(t / 130) + 0.02 * Math.sin(t / 47);
    dark.style.setProperty('--x', cx.toFixed(2) + '%'); dark.style.setProperty('--y', cy.toFixed(2) + '%');
    dark.style.setProperty('--r', (Math.min(innerWidth, 1400) * 0.2 * flick).toFixed(0) + 'px');
    wall.style.setProperty('--px', ((50 - cx) * 0.05).toFixed(2) + '%'); wall.style.setProperty('--py', ((50 - cy) * 0.05).toFixed(2) + '%');
    requestAnimationFrame(light);
  }
  if (!still) requestAnimationFrame(light);

  const vid = $('hero-video'), stillImg = $('hero-still');
  if (C.heroImage) { stillImg.onerror = () => { stillImg.onerror = null; stillImg.src = 'img/fresco.jpg'; }; stillImg.src = C.heroImage; }
  if (C.heroVideo && !still) {
    vid.loop = true; vid.src = C.heroVideo;
    vid.addEventListener('canplay', () => { vid.play().then(() => vid.classList.add('on')).catch(() => {}); }, { once: true });
    new IntersectionObserver(([e]) => { e.isIntersecting ? vid.play().catch(() => {}) : vid.pause(); }).observe(vid);
  }

  // ── the slabs adrift: named on hover, carried off by the scroll ────────
  const float = $('float');
  function captions() {
    float.querySelectorAll('.card').forEach((el) => {
      const k = classes.find((c) => c.name === el.dataset.class); if (!k) return;
      const mark = box * k.markX;
      el.querySelector('figcaption').innerHTML = `<b>${k.work || k.name}</b><span>${k.name} ${GRADE[k.name]} · 1 of ${k.edition}</span><span><i>${fmt(mark)} HYPE</i> mark · Ferryman pays ${fmt(mark * C.deskRate)}</span>`;
      el.setAttribute('aria-label', `${k.work || k.name}. ${k.name}, one of ${k.edition}. Mark ${fmt(mark)} HYPE.`);
    });
  }
  captions();
  let ticking = false;
  const drift = () => { ticking = false; float.style.setProperty('--s', Math.max(0, Math.min(1.4, scrollY / (scene.offsetHeight * 0.8))).toFixed(3)); };
  if (!still) { addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true }); drift(); }

  // ── how a draw works, stepped through ─────────────────────────────────
  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const short = (h) => '0x' + h.slice(0, 10) + '…' + h.slice(-6);
  const ex = { commit: hex(32), server: hex(32), client: hex(32), r: roll() };
  const STEPS = [
    ['Before any customer exists', 'A secret is hashed a hundred thousand times and only the last link is published on-chain. From then on we cannot change a single future draw without the chain noticing.',
      `committed  <b>${short(ex.commit)}</b>\nlinks      100,000`],
    ['You open a box', 'One transaction, paid in HYPE. Your browser adds a seed of its own that we cannot know in advance.',
      `openBox(machine 1, clientSeed)\nclientSeed <b>${short(ex.client)}</b>   (yours; made in this tab just now)`],
    ['We reveal the next link', 'The contract hashes what we reveal and accepts it only if it matches the commitment. Any other value is rejected.',
      `reveal     <b>${short(ex.server)}</b>\nkeccak(reveal) == committed   ✓`],
    ['The result is arithmetic', 'Both seeds, your address and the draw number are hashed into one number, and that number is walked down the published ladder. Every revealed seed is public, so anyone can redo the sum.',
      `roll       <b>${ex.r.toLocaleString('en')}</b> of 1,000,000\nclass      <b>${classFor(ex.r).name}</b>`],
    ['And if we never settle', 'After ten minutes you call the contract yourself and take the full box price back. It does not need us to be awake, willing or alive.',
      `refundUnsettled(drawId)   → <b>${box.toFixed(2)} HYPE</b> returned to you`],
  ];
  const tabs = [...document.querySelectorAll('.tabs button')];
  function step(i) {
    tabs.forEach((t, j) => t.setAttribute('aria-selected', j === i));
    const [h, p, c] = STEPS[i];
    $('pane').innerHTML = `<h3>${h}</h3><p>${p}</p><code>${c.replace(/\n/g, '<br>')}</code>`;
  }
  tabs.forEach((t, i) => { t.onclick = () => step(i); });
  document.querySelector('.tabs').onkeydown = (e) => {
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const n = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? i - 1 : -1;
    if (n >= 0 && n < tabs.length) { e.preventDefault(); step(n); tabs[n].focus(); }
  };
  step(0);

  // ── small motion ──────────────────────────────────────────────────────
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll('.rise').forEach((el, i) => { el.style.setProperty('--d', (i % 2) * 0.1 + 's'); io.observe(el); });
  const bar = document.querySelector('.bar');
  addEventListener('scroll', () => bar.classList.toggle('solid', scrollY > 40), { passive: true });
  if (!still) document.querySelectorAll('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect();
      el.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 14).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - (e.clientY - r.top) / r.height) * 10).toFixed(2) + 'deg'); });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
  });

  // The demo card leans toward the pointer.
  if (!still) {
    stage.addEventListener('pointermove', (e) => { if (turning) return; const r = stage.getBoundingClientRect(); demo.classList.add('tilting');
      demo.style.setProperty('--ty', (((e.clientX - r.left) / r.width - 0.5) * 22).toFixed(1) + 'deg');
      demo.style.setProperty('--tx', ((0.5 - (e.clientY - r.top) / r.height) * 14).toFixed(1) + 'deg'); });
    stage.addEventListener('pointerleave', () => { demo.classList.remove('tilting'); demo.style.setProperty('--ty', '0deg'); demo.style.setProperty('--tx', '0deg'); });
  }

  // Dust in the lamplight: a few dozen motes, drifting up, shifted by the scroll.
  const cv = $('motes');
  if (!still && cv.getContext) {
    const g = cv.getContext('2d'); let W = 0, H = 0, sy = 0; const dpr = Math.min(devicePixelRatio || 1, 2);
    const size = () => { W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; };
    size(); addEventListener('resize', size);
    const N = innerWidth < 820 ? 26 : 60, M = [];
    for (let i = 0; i < N; i++) M.push({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, p: Math.random() * 6.28, s: 0.4 + Math.random() });
    addEventListener('scroll', () => { sy = scrollY; document.documentElement.style.setProperty('--sy', (scrollY / innerHeight).toFixed(3)); }, { passive: true });
    let on = true; document.addEventListener('visibilitychange', () => { on = !document.hidden; if (on) requestAnimationFrame(dust); });
    function dust(t) {
      if (!on) return; g.clearRect(0, 0, W, H);
      for (const m of M) {
        m.y -= 0.00022 * m.s * m.z; m.x += Math.sin(t / 2600 + m.p) * 0.00012; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
        const y = (((m.y * H - sy * dpr * 0.35 * m.z) % H) + H) % H, a = (0.10 + 0.16 * (0.5 + 0.5 * Math.sin(t / 900 + m.p))) * m.z;
        g.beginPath(); g.arc(m.x * W, y, (0.6 + 1.3 * m.z) * dpr, 0, 6.28); g.fillStyle = `rgba(236,222,196,${a.toFixed(3)})`; g.fill();
      }
      requestAnimationFrame(dust);
    }
    requestAnimationFrame(dust);
  }

  // The shelf of works, and the feed of draws once there is a machine to read.
  const L = window.LIVE;
  window.CH.works().then((w) => { $('m-count').textContent = w.length; }); L.marquee($('h-marquee'));
  if (window.CH.live) { $('latest').hidden = false; $('latest-go').href = window.CH.link('open.html'); L.feed($('h-feed'), { n: 6 }); }

  // Drawing happens on its own page; here the buttons only say whether it is open.
  const CH = window.CH, go = $('draw');
  go.textContent = CH.live ? `Open a box · ${fmt(box)} HYPE` : 'Opening soon';
  $('status').innerHTML = CH.live ? '' : 'Not open yet. <a href="open.html?preview">Walk through a draw on a simulated chain</a>.';
})();
