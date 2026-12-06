const mediums = {
  letter: { label: 'Letter · 来信', cycles: 4 },
  art: { label: 'Illustration · 插画', cycles: 9 },
  project: { label: 'Fan project · 应援企划', cycles: 15 },
  animation: { label: 'Animation · 动画', cycles: 23 },
};

const samples = [
  { id: '001', title: '关于喜欢这件事 · On affection', creator: 'Ripple Mail', medium: 'letter', story: 'An illustrated letter about what it means to care for someone from afar.' },
  { id: '002', title: '关于信任这件事 · On trust', creator: 'Ripple Mail', medium: 'letter', story: 'A letter to the little sheep at sea, looking toward the same horizon.' },
  { id: '003', title: '星星邮票 · A stamp for a star', creator: 'Example entry', medium: 'art', story: 'An imagined stamp for a letter that has a very long way to travel.' },
  { id: '004', title: '生日集 · Birthday collection', creator: 'Example entry', medium: 'project', story: 'An example of fans collecting little notes for a birthday.' },
];

const storageKey = 'ripple-archive-demo-v1';
const byId = id => document.getElementById(id);
const form = byId('submit-ripple');
const wave = byId('wave');
const context = wave.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let local = [];
try { local = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch {}
if (!Array.isArray(local)) local = [];
local = local.filter(entry => entry && typeof entry.title === 'string' && Object.hasOwn(mediums, entry.medium));
let selected;
let preview;
let view = 'time';
let animation;

for (const [value, medium] of Object.entries(mediums)) {
  byId('medium').add(new Option(medium.label, value));
}

function signal(entry, t) {
  let hash = 0;
  for (const char of entry.id) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;
  const cycles = mediums[entry.medium].cycles + hash % 5 / 4;
  const phase = hash % 360 * Math.PI / 180;
  return Math.sin(2 * Math.PI * cycles * t + phase) * Math.sin(Math.PI * t);
}

function draw(blend = 1, entering = null) {
  const { width, height } = wave;
  const entries = [...samples, ...local];
  const points = Array.from({ length: 256 }, (_, index) => {
    const t = index / 255;
    return entries.reduce((sum, entry) => sum + signal(entry, t) * (entry === entering ? blend : 1), 0);
  });
  const axis = view === 'time' ? height / 2 : height - 34;
  context.fillStyle = '#191527';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = '#3c304c';
  context.lineWidth = 1;
  for (let x = 28; x < width; x += 46) {
    context.beginPath();
    context.moveTo(x, 14);
    context.lineTo(x, height - 20);
    context.stroke();
  }
  for (const y of [height / 4, axis, 3 * height / 4]) {
    context.beginPath();
    context.moveTo(18, y);
    context.lineTo(width - 18, y);
    context.stroke();
  }
  const focus = preview || selected;
  const scale = height * .34;
  const divisor = Math.max(2, ...points.map(Math.abs));
  if (view === 'time') {
    drawLine(points, '#ffb9c9', divisor, axis, scale);
    if (focus) drawLine(points.map((_, i) => signal(focus, i / 255)), '#b7cbff', 1, axis, scale * .65);
  } else {
    const spectrum = points => Array.from({ length: 36 }, (_, k) => {
      let real = 0;
      let imaginary = 0;
      points.forEach((value, index) => {
        const angle = 2 * Math.PI * index * (k + 1) / points.length;
        real += value * Math.cos(angle);
        imaginary += value * Math.sin(angle);
      });
      return 2 * Math.hypot(real, imaginary) / points.length;
    });
    const bins = spectrum(points);
    const focusBins = focus && spectrum(points.map((_, i) => signal(focus, i / 255)));
    const maximum = Math.max(1, ...bins, ...(focusBins || []));
    const spacing = (width - 52) / bins.length;
    for (let index = 0; index < bins.length; index++) {
      const x = 26 + index * spacing;
      const barHeight = bins[index] / maximum * height * .72;
      context.fillStyle = '#ffb9c9';
      context.fillRect(x, axis - barHeight, spacing * .64, barHeight);
      if (focusBins) {
        const focusHeight = focusBins[index] / maximum * height * .72;
        context.fillStyle = '#b7cbff';
        context.fillRect(x + spacing * .64, axis - focusHeight, spacing * .24, focusHeight);
      }
    }
  }
}

function drawLine(points, color, divisor, axis, scale) {
  context.beginPath();
  points.forEach((value, index) => {
    const x = 24 + index / (points.length - 1) * (wave.width - 48);
    const y = axis - value / divisor * scale;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.strokeStyle = color;
  context.lineWidth = 2.5;
  context.stroke();
}

function updateSelection() {
  for (const button of byId('entries').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(!preview && button.dataset.id === selected?.id));
  }
  const focus = preview || selected;
  const label = focus ? (preview ? 'Preview · ' : 'Selected ripple · ') + focus.title
    : 'Select an archive entry to explore its signal.';
  byId('signal-help').textContent = label;
  wave.setAttribute('aria-label', (view === 'time' ? 'Collective waveform. ' : 'Collective magnitude spectrum. ') + label);
}

function setView(next) {
  view = next;
  byId('time').setAttribute('aria-pressed', String(view === 'time'));
  byId('spectrum').setAttribute('aria-pressed', String(view === 'spectrum'));
  updateSelection();
  draw();
}

function renderEntries() {
  const container = byId('entries');
  container.replaceChildren();
  byId('count').textContent = (samples.length + local.length) + ' ripples · 道波纹';
  for (const entry of [...samples, ...local]) {
    const card = document.createElement('article');
    card.className = 'entry';
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.id = entry.id;
    button.textContent = entry.title;
    button.addEventListener('click', () => {
      selected = entry;
      preview = null;
      updateSelection();
      draw();
    });
    const creator = document.createElement('p');
    creator.textContent = entry.creator + ' · ' + mediums[entry.medium].label;
    const story = document.createElement('p');
    story.textContent = entry.story;
    card.append(button, creator, story);
    const url = originalUrl(entry.url);
    if (url) {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = 'Original work · 原作品';
      card.append(link);
    }
    container.append(card);
  }
  updateSelection();
}

function originalUrl(value) {
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol)) return url.href;
  } catch {}
  return '';
}

function animateEntry(entry) {
  cancelAnimationFrame(animation);
  if (reducedMotion.matches) return draw();
  const start = performance.now();
  function frame(now) {
    const blend = Math.min(1, (now - start) / 1100);
    draw(blend, entry);
    if (blend < 1) animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
}

byId('time').addEventListener('click', () => setView('time'));
byId('spectrum').addEventListener('click', () => setView('spectrum'));
let draftId;
function draftSignalId() {
  if (!draftId) draftId = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random();
  return draftId;
}
byId('preview').addEventListener('click', () => {
  preview = { id: draftSignalId(), medium: form.elements.medium.value, title: form.elements.title.value.trim() || 'Your ripple · 你的波纹' };
  setView('time');
  byId('status').textContent = 'Preview is ready in the collective signal above. · 可在上方查看预览。';
  wave.scrollIntoView({ block: 'center' });
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const url = originalUrl(data.url);
  if (!data.title.trim() || !data.creator.trim() || !data.story.trim() || (data.url && !url)) {
    byId('status').textContent = 'Enter a title, creator, and story. Links must use HTTP or HTTPS.';
    return;
  }
  const entry = { ...data, id: draftSignalId(), title: data.title.trim(), creator: data.creator.trim(), story: data.story.trim(), url };
  const next = [...local, entry];
  let saved = false;
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    saved = true;
  } catch {}
  local = next;
  selected = entry;
  preview = null;
  draftId = null;
  form.reset();
  renderEntries();
  byId('status').textContent = saved
    ? 'Your ripple is in this browser’s archive. · 你的波纹已加入本浏览器的档案。'
    : 'Your ripple is in this session’s archive. · 你的波纹已加入本次会话的档案。';
  wave.scrollIntoView({ block: 'center' });
  animateEntry(entry);
});
renderEntries();
draw();
