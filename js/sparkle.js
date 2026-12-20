/* Golden sparkle cursor trail. pointer-events none; does not block clicks or drags. */
(function () {
  const canvas = document.getElementById("sparkle-trail");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const particles = [];
  const MAX = 90;
  let lastX = null;
  let lastY = null;
  let running = true;
  let raf = 0;

  const PALETTE = ["#ffedc5", "#ecc27d", "#ffce71", "#fffbe3", "#ffffe5"];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(x, y, burst) {
    const n = burst ? 3 : 1;
    for (let i = 0; i < n; i++) {
      if (particles.length >= MAX) particles.shift();
      const star = Math.random() > 0.42;
      particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.55,
        vy: -0.15 - Math.random() * 0.45,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.08,
        life: 1,
        decay: 0.016 + Math.random() * 0.018,
        size: star ? 5 + Math.random() * 7 : 1.4 + Math.random() * 2.2,
        star: star,
        color: PALETTE[(Math.random() * PALETTE.length) | 0],
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }

  function drawStar(p, alpha) {
    const s = p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.18, -s * 0.18);
    ctx.lineTo(s, 0);
    ctx.lineTo(s * 0.18, s * 0.18);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.18, s * 0.18);
    ctx.lineTo(-s, 0);
    ctx.lineTo(-s * 0.18, -s * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = "#fffbe3";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.8, s * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDust(p, alpha) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.lineTo(p.size * 0.45, 0);
    ctx.lineTo(0, p.size);
    ctx.lineTo(-p.size * 0.45, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function tick() {
    if (!running) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.008;
      p.rot += p.vr;
      p.twinkle += 0.18;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, p.life) * (0.55 + 0.45 * Math.sin(p.twinkle));
      if (p.star) drawStar(p, alpha);
      else drawDust(p, alpha);
    }
    raf = requestAnimationFrame(tick);
  }

  function onMove(ev) {
    const x = ev.clientX;
    const y = ev.clientY;
    if (lastX == null) {
      lastX = x;
      lastY = y;
      spawn(x, y, true);
      return;
    }
    const dx = x - lastX;
    const dy = y - lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    const steps = Math.min(6, Math.max(1, Math.floor(dist / 10)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      spawn(lastX + dx * t, lastY + dy * t, dist > 28);
    }
    lastX = x;
    lastY = y;
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) tick();
    else cancelAnimationFrame(raf);
  });
  tick();
})();
