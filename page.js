{
const B = window.BOSTON, $ = s => document.querySelector(s), names = {larceny: 'Furto', assault: 'Agressão', burglary: 'Arrombamento', robbery: 'Roubo'};
const box = `-6 -6 ${B.w + 12} ${B.h + 12}`;
const mix = (stops, t) => {                      // piecewise-linear colour scale
  const x = Math.min(Math.max(t, 0), 1) * (stops.length - 1), i = Math.min(Math.floor(x), stops.length - 2), f = x - i;
  return `rgb(${stops[i].map((c, j) => Math.round(c + (stops[i + 1][j] - c) * f))})`;
};
const cells = fill => B.cells.map((d, i) => `<path class="cell" d="${d}" fill="${fill(i)}"/>`).join('');
const hoods = `<path class="hoodl" d="${B.hoods.join('')}"/>`, hot = top => `<path class="hot" d="${top.map(i => B.cells[i]).join('')}"/>`;

const day = [[214, 230, 250], [107, 171, 240], [37, 125, 224], [20, 45, 110]];

// Hero: Natal with invented hotspots that flow like a liquid. A new week every 5 s; after the last week, the next crime.
// Each week is 6 gaussian blobs. In transit a blob splits into droplets that leave one after the other and merge again.
const N = window.NATAL, canvas = $('#map'), pen = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');         // then the hotspots cross-fade in place
const crimes = Object.keys(N.crimes), PERIOD = 5000, FLOW = 3600, DROPS = 5, STEP = 8, PAD = 8;
const cols = Math.ceil((N.w + 2 * PAD) / STEP) + 1, rows = Math.ceil((N.h + 2 * PAD) / STEP) + 1;
const field = new Float32Array(cols * rows), city = new Path2D(N.city), grid = new Path2D(N.cells), bairros = new Path2D(N.hoods);
const small = Object.assign(document.createElement('canvas'), {width: cols, height: rows}), dots = small.getContext('2d'), pixels = dots.createImageData(cols, rows);
const inside = (() => {                                              // grid points on land, for the "top 5%" outline
  const list = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (pen.isPointInPath(city, x * STEP - PAD, y * STEP - PAD)) list.push(y * cols + x);
  return list;
})();
const ramp = Array.from({length: 256}, (_, i) => mix(day, Math.sqrt(i / 255)).match(/\d+/g).map(Number));
let crime = 0, week = 0, chosen = false, playing = true, seen = true, clock = 0, last = 0, flows = [], base = [0, 0];

const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10);
function pair(from, to) {                                            // match blobs so that the total travel is shortest
  let best, least = Infinity;
  (function walk(left, order, cost) {
    if (cost >= least) return;
    if (!left.length) { least = cost; best = order; return; }
    const p = from[order.length];
    left.forEach((q, i) => walk(left.filter((_, k) => k !== i), [...order, q], cost + Math.hypot(p[0] - q[0], p[1] - q[1])));
  })(to, [], 0);
  return from.map((p, i) => [p, best[i]]);
}
function go(c, w) {
  const [b0, ...from] = N.crimes[crimes[crime]][week], [b1, ...to] = N.crimes[crimes[c]][w];
  crime = c; week = w; clock = 0; base = [b0, b1]; flows = pair(from, to);
  document.querySelectorAll('#pick button').forEach((b, i) => b.setAttribute('aria-pressed', i === crime));
}
function add(x, y, height, radius) {
  const kx = [], r2 = 2 * radius * radius, reach = radius * 3.2;
  const x0 = Math.max(0, Math.floor((x - reach + PAD) / STEP)), x1 = Math.min(cols - 1, Math.ceil((x + reach + PAD) / STEP));
  const y0 = Math.max(0, Math.floor((y - reach + PAD) / STEP)), y1 = Math.min(rows - 1, Math.ceil((y + reach + PAD) / STEP));
  for (let i = x0; i <= x1; i++) kx[i] = Math.exp(-((i * STEP - PAD - x) ** 2) / r2);
  for (let j = y0; j <= y1; j++) { const k = height * Math.exp(-((j * STEP - PAD - y) ** 2) / r2); for (let i = x0; i <= x1; i++) field[j * cols + i] += k * kx[i]; }
}
function flow() {
  const t = Math.min(clock / FLOW, 1), e = ease(t);
  field.fill(base[0] + (base[1] - base[0]) * e);
  flows.forEach(([p, q], n) => {
    if (calm.matches) { add(p[0], p[1], p[2] * (1 - e), p[3]); add(q[0], q[1], q[2] * e, q[3]); return; }
    const dx = q[0] - p[0], dy = q[1] - p[1];
    for (let d = 0; d < DROPS; d++) {
      const f = ease((t - .3 * d / (DROPS - 1)) / .7), arc = Math.sin(Math.PI * f), bend = arc * (n % 2 ? .24 : -.24) * (1 + .35 * (d - 2));
      const sway = 5 * Math.sin(clock / 700 + n * 2 + d) * arc;
      add(p[0] + dx * f - dy * bend + sway, p[1] + dy * f + dx * bend + sway, (p[2] + (q[2] - p[2]) * f) / DROPS * (1 + .25 * arc), (p[3] + (q[3] - p[3]) * f) * (1 - .12 * arc));
    }
  });
}
function level() {                                                   // value that 5% of the land exceeds
  const bins = new Uint32Array(1024); let left = inside.length * .05, b = 1023;
  for (const i of inside) bins[Math.min(1023, field[i] * 800 | 0)]++;
  while (b > 0 && left > bins[b]) left -= bins[b--];
  return (b + 1 - left / Math.max(1, bins[b])) / 800;
}
function outline(v) {                                                // marching squares
  const path = new Path2D(), at = (i, x, y) => [x * STEP - PAD, y * STEP - PAD, field[i]];
  const cut = (a, b) => { const f = (v - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  for (let y = 0; y < rows - 1; y++) for (let x = 0; x < cols - 1; x++) {
    const i = y * cols + x, m = (field[i] > v) + (field[i + 1] > v) + (field[i + cols] > v) + (field[i + cols + 1] > v);
    if (!m || m === 4) continue;
    const c = [at(i, x, y), at(i + 1, x + 1, y), at(i + cols + 1, x + 1, y + 1), at(i + cols, x, y + 1)], hit = [];
    c.forEach((a, k) => { const b = c[(k + 1) % 4]; if (a[2] > v !== b[2] > v) hit.push(cut(a, b)); });
    for (let k = 0; k + 1 < hit.length; k += 2) { path.moveTo(...hit[k]); path.lineTo(...hit[k + 1]); }
  }
  return path;
}
function paint() {
  flow();
  for (let i = 0; i < field.length; i++) { const c = ramp[Math.min(255, field[i] * 255 | 0)], o = i * 4; pixels.data[o] = c[0]; pixels.data[o + 1] = c[1]; pixels.data[o + 2] = c[2]; pixels.data[o + 3] = 255; }
  dots.putImageData(pixels, 0, 0);
  const z = canvas.height / (N.h + 2 * PAD), rim = outline(level());
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.setTransform(z, 0, 0, z, PAD * z, PAD * z);
  pen.save(); pen.clip(city);
  pen.imageSmoothingQuality = 'high'; pen.drawImage(small, -PAD - STEP / 2, -PAD - STEP / 2, cols * STEP, rows * STEP);
  pen.lineWidth = 1.3; pen.strokeStyle = '#ffffffa6'; pen.stroke(grid);
  pen.lineCap = 'round'; pen.strokeStyle = '#f4723038'; pen.lineWidth = 14; pen.stroke(rim);
  pen.restore();
  pen.lineWidth = 1.4; pen.strokeStyle = '#1f2d5c5c'; pen.stroke(bairros);
  pen.save(); pen.clip(city); pen.lineCap = 'round'; pen.strokeStyle = '#f47230'; pen.lineWidth = 4.5; pen.stroke(rim); pen.restore();
}
function frame(now) {
  requestAnimationFrame(frame);
  const step = Math.min(now - last, 100); last = now;
  if (!playing || !seen) return;
  const moving = clock < FLOW; clock += step;
  if (clock >= PERIOD) { const w = (week + 1) % N.crimes[crimes[crime]].length; go(!w && !chosen ? (crime + 1) % crimes.length : crime, w); }
  if (moving) paint();
}
function button() {
  $('#play').setAttribute('aria-label', playing ? 'Pausar a animação' : 'Continuar a animação');
  $('#play').innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="${playing ? 'M3 2h3.500v12H3zM9.500 2H13v12H9.500z' : 'M4 2l10 6-10 6z'}"/></svg>`;
}
$('#pick').innerHTML = crimes.map((k, i) => `<button value="${i}">${names[k]}</button>`).join('');
$('#pick').addEventListener('click', e => { if (e.target.value) { chosen = playing = true; go(+e.target.value, 0); button(); } });
$('#play').addEventListener('click', () => { playing = !playing; button(); });
canvas.parentElement.style.aspectRatio = (N.w + 2 * PAD) / (N.h + 2 * PAD);
new ResizeObserver(() => { const d = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(canvas.clientWidth * d); canvas.height = Math.round(canvas.clientHeight * d); paint(); }).observe(canvas);
new IntersectionObserver(([v]) => { seen = v.isIntersecting; }).observe(canvas);
go(0, 0); clock = FLOW; button(); requestAnimationFrame(frame);

const L = B.crimes.larceny, top = Math.max(...L.forecast);
document.querySelectorAll('#steps svg').forEach(s => {
  const k = s.dataset.k, v = L[k];
  s.setAttribute('viewBox', box);
  s.innerHTML = cells(i => k === 'error'
    ? mix(v[i] < 0 ? [[232, 236, 243], [244, 114, 48], [150, 50, 5]] : [[232, 236, 243], [37, 125, 224], [20, 45, 110]], Math.min(Math.abs(v[i]) / 5, 1))
    : mix(day, Math.sqrt(v[i] / top))) + hoods + (k === 'forecast' ? hot(L.top) : '');
});

document.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', () => { $('.menu').open = false; }));

const tabs = [...document.querySelectorAll('[role=tab]')];
const open = t => { tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#' + b.getAttribute('aria-controls')).hidden = !on; }); };
tabs.forEach((t, i) => {
  t.addEventListener('click', () => open(t));
  t.addEventListener('keydown', e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; open(n); n.focus(); } });
});
}
