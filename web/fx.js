/* Shared motion: cards lean toward the pointer and catch the light. No dependencies.
   Any element with [data-tilt] gets --rx/--ry (lean) and --mx/--my (where the light falls). */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = null;
  const leave = (el) => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.classList.remove('lit'); };
  if (!calm) document.addEventListener('pointermove', (e) => {
    const el = e.target.closest && e.target.closest('[data-tilt]');
    if (cur && cur !== el) { leave(cur); cur = null; }
    if (!el) return; cur = el;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = Number(el.dataset.tilt) || 12;
    el.style.setProperty('--ry', ((x - 0.5) * k).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((0.5 - y) * k * 0.8).toFixed(2) + 'deg');
    el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%'); el.classList.add('lit');
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (cur) { leave(cur); cur = null; } }, true);
  // On a phone the navigation folds behind a button.
  const bar = document.querySelector('.bar'), nav = bar && bar.querySelector('nav');
  if (nav) { const b = document.createElement('button'); b.className = 'menu'; b.setAttribute('aria-label', 'Menu'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = '<i></i><i></i>';
    b.onclick = () => { const o = bar.classList.toggle('open'); b.setAttribute('aria-expanded', o); document.body.classList.toggle('menu-open', o); };
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) { bar.classList.remove('open'); document.body.classList.remove('menu-open'); } }); bar.appendChild(b); }
  // Sections ease in as they are reached.
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { threshold: 0.08 });
  document.querySelectorAll('.doc section, .draws').forEach((s) => { s.classList.add('ease-in'); io.observe(s); });
})();
