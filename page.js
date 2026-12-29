{
const B = window.BOSTON, $ = s => document.querySelector(s), names = {larceny: 'Furto', assault: 'Agressão', burglary: 'Arrombamento', robbery: 'Roubo'};
const box = `-6 -6 ${B.w + 12} ${B.h + 12}`, nf = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 1, minimumFractionDigits: 1}), nf2 = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 2});
const show = v => v < 1 ? nf2.format(v) : nf.format(v);
const mix = (stops, t) => {                      // piecewise-linear colour scale
  const x = Math.min(Math.max(t, 0), 1) * (stops.length - 1), i = Math.min(Math.floor(x), stops.length - 2), f = x - i;
  return `rgb(${stops[i].map((c, j) => Math.round(c + (stops[i + 1][j] - c) * f))})`;
};
const night = [[44, 65, 127], [61, 127, 214], [169, 208, 251], [255, 255, 255]], day = [[214, 230, 250], [107, 171, 240], [37, 125, 224], [20, 45, 110]];
const cells = fill => B.cells.map((d, i) => `<path class="cell" data-i="${i}" d="${d}" fill="${fill(i)}"/>`).join('');
const hoods = `<path class="hoodl" d="${B.hoods.join('')}"/>`, hot = top => `<path class="hot" d="${top.map(i => B.cells[i]).join('')}"/>`;

const map = $('#map'); let crime = 'larceny';
map.setAttribute('viewBox', box);
function summary() {
  const c = B.crimes[crime], all = c.forecast.reduce((a, b) => a + b, 0), top = c.top.reduce((a, i) => a + c.forecast[i], 0);
  $('#read').textContent = `${names[crime]}: ${c.top.length} das ${B.cells.length} células concentram ${Math.round(top / all * 100)}% das ocorrências previstas. Passe o cursor ou toque no mapa para ver cada uma.`;
}
function draw() {
  const c = B.crimes[crime], max = Math.max(...c.forecast);
  map.innerHTML = cells(i => mix(night, Math.sqrt(c.forecast[i] / max))) + hoods + hot(c.top) + '<path class="sel" d=""/>';
  document.querySelectorAll('#pick button').forEach(b => b.setAttribute('aria-pressed', b.value === crime));
  summary();
}
$('#pick').innerHTML = Object.entries(names).map(([k, n]) => `<button value="${k}">${n}</button>`).join('');
$('#pick').addEventListener('click', e => { if (e.target.value) { crime = e.target.value; draw(); } });
map.addEventListener('pointermove', pick); map.addEventListener('pointerdown', pick);
map.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { map.querySelector('.sel').setAttribute('d', ''); summary(); } });
function pick(e) {
  const i = e.target.dataset.i; if (i === undefined) return;
  map.querySelector('.sel').setAttribute('d', B.cells[i]);
  $('#read').textContent = `${B.hood[i]}, célula ${i}: ${show(B.crimes[crime].forecast[i])} ocorrências de ${names[crime].toLowerCase()} previstas na semana.`;
}
draw();

const L = B.crimes.larceny, top = Math.max(...L.forecast);
document.querySelectorAll('#steps svg').forEach(s => {
  const k = s.dataset.k, v = L[k];
  s.setAttribute('viewBox', box);
  s.innerHTML = cells(i => k === 'error'
    ? mix(v[i] < 0 ? [[232, 236, 243], [244, 114, 48], [150, 50, 5]] : [[232, 236, 243], [37, 125, 224], [20, 45, 110]], Math.min(Math.abs(v[i]) / 5, 1))
    : mix(day, Math.sqrt(v[i] / top))) + hoods + (k === 'forecast' ? hot(L.top) : '');
});

const tabs = [...document.querySelectorAll('[role=tab]')];
const open = t => { tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#' + b.getAttribute('aria-controls')).hidden = !on; }); };
tabs.forEach((t, i) => {
  t.addEventListener('click', () => open(t));
  t.addEventListener('keydown', e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; open(n); n.focus(); } });
});
}
