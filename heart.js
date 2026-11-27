const canvas = document.querySelector('#scene');
const context = canvas.getContext('2d', { alpha: true });
const spin = document.querySelector('#spin');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const points = [];
const sparks = [];
const shades = ['#9b285e', '#bc356d', '#df4b83', '#ff659d', '#ff93bd', '#ffc3dc', '#fff0f6'];
const stars = Array.from({ length: 135 }, (_, i) => [
  (i * .61803398875) % 1, ((i + 13) * .41421356237) % 1, .5 + (i % 5) / 5
]);
let width, height, scale, centerX, centerY;
let yaw = -.28;
let pitch = -.09;
let rotating = !motion.matches;
let flash = 0;
let drag;
let last;

for (let ring = 1; ring <= 40; ring++) {
  const latitude = Math.PI * ring / 41;
  const radius = Math.sin(latitude);
  const count = Math.max(14, Math.round(114 * radius));
  for (let i = 0; i < count; i++) {
    const angle = (i + (ring % 2) * .5) * 2 * Math.PI / count;
    const x = 16 * Math.sin(angle) ** 3;
    const y = 13 * Math.cos(angle) - 5 * Math.cos(2 * angle)
      - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
    points.push([radius * x, -radius * y, 7.2 * Math.cos(latitude), (ring * 7 + i * 13) % 23]);
  }
}

function resize() {
  const bounds = canvas.getBoundingClientRect();
  width = bounds.width;
  height = bounds.height;
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  context.setTransform(density, 0, 0, density, 0, 0);
  scale = Math.min(width / 41, height / 51, 19);
  centerX = width / 2;
  centerY = height * .47;
}
function updateSpin() {
  spin.textContent = rotating ? '暂停旋转' : '开始旋转';
}
function burst(x, y) {
  if (motion.matches) return;
  flash = 1;
  for (let i = 0; i < 80; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 45 + Math.random() * 265;
    sparks.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 28,
      life: .48 + Math.random() * .55, size: 1 + Math.random() * 2.4, color: shades[3 + i % 4]
    });
  }
  if (sparks.length > 400) sparks.splice(0, sparks.length - 400);
}
function draw(now) {
  const dt = Math.min((now - (last ?? now)) / 1000, .045);
  last = now;
  if (rotating && !drag) yaw += dt * .68;
  flash = Math.max(0, flash - dt * 2.5);
  const pulse = 1 + flash * .1 + (rotating && !motion.matches ? Math.sin(now / 520) * .016 : 0);
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  context.clearRect(0, 0, width, height);
  for (const [x, y, size] of stars) {
    context.fillStyle = '#f1a5ca';
    context.globalAlpha = .13 + size * .1;
    context.fillRect(x * width, y * height, size, size);
  }
  context.globalAlpha = 1;
  const glowRadius = Math.min(width, height) * .47;
  const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, glowRadius);
  glow.addColorStop(0, 'rgba(247,49,117,' + (.18 + flash * .15) + ')');
  glow.addColorStop(1, 'rgba(247,49,117,0)');
  context.fillStyle = glow;
  context.fillRect(centerX - glowRadius, centerY - glowRadius, glowRadius * 2, glowRadius * 2);

  const projected = points.map(([x, y, z, seed]) => {
    const depth = z * cy - x * sy;
    return [x * cy + z * sy, y * cp - depth * sp, y * sp + depth * cp, seed];
  }).sort((a, b) => a[2] - b[2]);
  for (const [x, y, z, seed] of projected) {
    const perspective = 63 / (63 - z);
    const factor = scale * perspective * pulse;
    const light = Math.max(0, Math.min(6, Math.floor(3.25 + z / 4 - y / 11 + (seed === 0 ? 2 : 0))));
    context.globalAlpha = z < -2 ? .39 : .88;
    context.fillStyle = shades[light];
    const size = Math.max(.85, Math.min(3.7, scale * (.13 + seed / 210) * perspective));
    const screenX = centerX + x * factor;
    const screenY = centerY + y * factor;
    context.beginPath();
    context.arc(screenX, screenY, size, 0, Math.PI * 2);
    context.fill();
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const particle = sparks[i];
    particle.life -= dt;
    if (particle.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 120 * dt;
    context.globalAlpha = Math.min(1, particle.life * 1.8);
    context.fillStyle = particle.color;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  requestAnimationFrame(draw);
}

canvas.addEventListener('pointerdown', event => {
  if (drag || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (Math.hypot(dx, dy) < 5 && !drag.moved) return;
  drag.moved = true;
  yaw = drag.yaw + dx * .011;
  pitch = Math.max(-1.2, Math.min(1.2, drag.pitch + dy * .009));
});
canvas.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  if (!drag.moved) {
    const bounds = canvas.getBoundingClientRect();
    burst(event.clientX - bounds.left, event.clientY - bounds.top);
  }
  drag = undefined;
});
canvas.addEventListener('lostpointercapture', event => {
  if (drag?.id === event.pointerId) drag = undefined;
});
spin.addEventListener('click', () => {
  rotating = !rotating;
  updateSpin();
});
document.querySelector('#burst').addEventListener('click', () => burst(centerX, centerY));
motion.addEventListener('change', () => {
  if (motion.matches) rotating = false;
  updateSpin();
});
window.addEventListener('resize', resize);
resize();
updateSpin();
requestAnimationFrame(draw);

const photoViewer = document.querySelector('#photo-viewer');
const fullPhoto = photoViewer.querySelector('img');
document.querySelectorAll('[data-photo]').forEach(button => {
  button.addEventListener('click', () => {
    const thumbnail = button.querySelector('img');
    fullPhoto.src = thumbnail.src;
    fullPhoto.alt = thumbnail.alt;
    photoViewer.showModal();
  });
});
document.querySelector('#close-photo').addEventListener('click', () => photoViewer.close());
photoViewer.addEventListener('click', event => {
  if (event.target === photoViewer) photoViewer.close();
});
