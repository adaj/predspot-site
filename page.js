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

// Hero: Natal with invented events. A new week every 5 s; after the last week, the next crime.
const N = window.NATAL, map = $('#map'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const crimes = Object.keys(N.crimes), scale = Object.fromEntries(crimes.map(c => [c, Math.max(...N.crimes[c].flatMap(w => w.v))]));
let crime = 0, week = 0, chosen = false, playing = !still, timer, front = 0;
map.setAttribute('viewBox', `-6 -6 ${N.w + 12} ${N.h + 12}`);
map.innerHTML = N.cells.map(d => `<path class="cell" d="${d}" style="transition-delay:${Math.round(+d.match(/ (\d+)/)[1] * .7)}ms"/>`).join('') + `<path class="hoodl" d="${N.hoods}"/><path class="hot"/><path class="hot"/>`;
const tiles = [...map.querySelectorAll('.cell')], hots = [...map.querySelectorAll('.hot')];
function draw() {
  const c = crimes[crime], w = N.crimes[c][week];
  tiles.forEach((t, i) => { t.style.fill = mix(day, Math.sqrt(w.v[i] / scale[c])); });
  hots[front].style.opacity = 0; front = 1 - front;
  hots[front].setAttribute('d', w.hot); hots[front].style.opacity = 1;
  document.querySelectorAll('#pick button').forEach((b, i) => b.setAttribute('aria-pressed', i === crime));
}
function next() {
  if (document.hidden) return;
  week = (week + 1) % N.crimes[crimes[crime]].length;
  if (!week && !chosen) crime = (crime + 1) % crimes.length;
  draw();
}
function run() {
  clearInterval(timer); if (playing) timer = setInterval(next, 5000);
  $('#play').setAttribute('aria-label', playing ? 'Pausar a animação' : 'Continuar a animação');
  $('#play').innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="${playing ? 'M3 2h3.500v12H3zM9.500 2H13v12H9.500z' : 'M4 2l10 6-10 6z'}"/></svg>`;
}
$('#pick').innerHTML = crimes.map((k, i) => `<button value="${i}">${names[k]}</button>`).join('');
$('#pick').addEventListener('click', e => { if (e.target.value) { crime = +e.target.value; week = 0; chosen = true; draw(); run(); } });
$('#play').addEventListener('click', () => { playing = !playing; run(); });
draw(); run();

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
