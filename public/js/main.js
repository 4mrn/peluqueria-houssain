document.addEventListener('DOMContentLoaded', () => {
  // ─── Hamburger ──────────────────────────────
  const h = document.getElementById('hamburger');
  const n = document.getElementById('nav');
  if (h && n) {
    h.addEventListener('click', () => {
      h.classList.toggle('hamburger--active');
      n.classList.toggle('nav--open');
      document.body.classList.toggle('no-scroll');
    });
    document.querySelectorAll('.nav__link').forEach(l => {
      l.addEventListener('click', () => {
        h.classList.remove('hamburger--active');
        n.classList.remove('nav--open');
        document.body.classList.remove('no-scroll');
      });
    });
  }

  // ─── Active page ────────────────────────────
  const cur = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav__link').forEach(l => {
    if (l.getAttribute('href') === cur) l.classList.add('nav__link--active');
  });

  // ─── Header scroll ──────────────────────────
  const header = document.getElementById('header');
  if (header) {
    let last = 0;
    window.addEventListener('scroll', () => {
      const c = window.pageYOffset;
      header.classList.toggle('header--scrolled', c > 60);
      header.classList.toggle('header--hidden', c > last && c > 300);
      last = c;
    });
  }

  // ─── Stats counter ──────────────────────────
  const counters = document.querySelectorAll('.stats__number');
  if (counters.length) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const target = parseInt(el.dataset.count);
          if (!target || el.dataset.counted) return;
          el.dataset.counted = '1';
          animateCounter(el, target);
        }
      });
    }, { threshold: 0.5 });
    counters.forEach(c => obs.observe(c));
  }

  function animateCounter(el, target) {
    let current = 0;
    const step = Math.ceil(target / 60);
    const interval = setInterval(() => {
      current += step;
      if (current >= target) { current = target; clearInterval(interval); }
      el.textContent = current + (el.dataset.suffix || '');
    }, 25);
  }

  // ─── Testimonials carousel ──────────────────
  const track = document.querySelector('.testimonios-track');
  const dots = document.querySelectorAll('.testimonios-dot');
  const prev = document.getElementById('testPrev');
  const next = document.getElementById('testNext');
  if (track) {
    let idx = 0;
    const slides = track.children.length;
    function goTo(i) {
      idx = i;
      if (idx < 0) idx = slides - 1;
      if (idx >= slides) idx = 0;
      track.style.transform = `translateX(-${idx * 100}%)`;
      dots.forEach((d, j) => d.classList.toggle('testimonios-dot--active', j === idx));
    }
    dots.forEach((d, i) => d.addEventListener('click', () => goTo(i)));
    if (prev) prev.addEventListener('click', () => goTo(idx - 1));
    if (next) next.addEventListener('click', () => goTo(idx + 1));
    setInterval(() => goTo(idx + 1), 5000);
  }

  // ─── Scroll reveal ──────────────────────────
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('revealed'); });
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

  // ─── Toast ──────────────────────────────────
  window.showToast = function (msg, isError) {
    let toast = document.getElementById('toast');
    if (!toast) {
      toast = document.createElement('div'); toast.id = 'toast'; toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<i class="fas ${isError ? 'fa-exclamation-circle' : 'fa-check-circle'}"></i><span>${msg}</span>`;
    toast.className = 'toast toast--visible' + (isError ? ' toast--error' : '');
    setTimeout(() => toast.classList.remove('toast--visible'), 4500);
  };

  // ─── Load stats if on page ──────────────────
  const statsContainer = document.getElementById('statsContainer');
  if (statsContainer) {
    fetch('/api/stats').then(r => r.json()).then(data => {
      const map = { totalStats: data.total, hoyStats: data.hoy, clientesStats: data.clientes, pendientesStats: data.pendientes };
      Object.entries(map).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el) el.dataset.count = val;
      });
    }).catch(() => {});
  }
});
