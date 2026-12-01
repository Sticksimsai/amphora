/* Shared motion: cards lean toward the pointer and catch the light. No dependencies.
   Any element with [data-tilt] gets --rx/--ry (lean) and --mx/--my (where the light falls). */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let cur = null;
  const leave = (el) => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.classList.remove('lit'); };
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest && e.target.closest('[data-tilt]');
    if (cur && cur !== el) { leave(cur); cur = null; }
    if (!el) return; cur = el;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = Number(el.dataset.tilt) || 12;
    el.style.setProperty('--ry', ((x - 0.5) * k).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((0.5 - y) * k * 0.8).toFixed(2) + 'deg');
    el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%'); el.classList.add('lit');
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (cur) { leave(cur); cur = null; } }, true);
  // Sections ease in as they are reached.
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { threshold: 0.08 });
  document.querySelectorAll('.doc section, .draws').forEach((s) => { s.classList.add('ease-in'); io.observe(s); });
})();
