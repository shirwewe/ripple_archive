(() => {
  const medium = document.getElementById('explore-medium');
  const from = document.getElementById('explore-from');
  const to = document.getElementById('explore-to');
  const timeButton = document.getElementById('view-time');
  const spectrumButton = document.getElementById('view-spectrum');
  const canvas = document.getElementById('collective-chart');
  const paint = canvas.getContext('2d');
  const count = document.getElementById('explore-count');
  const list = document.getElementById('explore-works');
  const chartSummary = document.getElementById('explore-chart-summary');
  const scale = document.getElementById('explore-scale');
  const dateError = document.getElementById('explore-date-error');
  const entries = rippleArchive.entries();
  const sampleCount = 256;
  let signal;
  let spectrum;
  let view = 'time';

  function draw() {
    const values = view === 'time' ? signal : spectrum;
    const peak = Math.max(0, ...values.map(Math.abs));
    const highestBin = spectrum.indexOf(Math.max(...spectrum));
    scale.textContent = view === 'time'
      ? rippleLanguage.text('0–100% of the signal window', '信号时段 0–100%')
      : rippleLanguage.text('Horizontal axis shows cycles per signal window', '横轴为每个信号时段的振荡次数');
    chartSummary.textContent = !peak ? rippleLanguage.text('No signal to display', '暂无波形') : view === 'time'
      ? rippleLanguage.text('Peak amplitude ', '峰值振幅 ') + peak.toFixed(2)
      : rippleLanguage.text('Strongest frequency bin ', '主频分量 ') + highestBin;

    if (!paint) return;
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = bounds.width;
    const height = bounds.height;
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    paint.setTransform(ratio, 0, 0, ratio, 0, 0);

    const left = 28;
    const right = width - 18;
    const top = 17;
    const bottom = height - 26;
    const baseline = view === 'time' ? (bottom + top) / 2 : bottom;
    paint.strokeStyle = '#644459';
    paint.fillStyle = '#d1aebf';
    paint.font = '11px Segoe UI, sans-serif';
    paint.beginPath();
    paint.moveTo(left, top);
    paint.lineTo(left, bottom);
    paint.lineTo(right, bottom);
    paint.moveTo(left, baseline);
    paint.lineTo(right, baseline);
    paint.stroke();

    const interval = view === 'time' ? 25 : Math.max(3, Math.ceil((values.length - 1) / 5));
    const axisMax = view === 'time' ? 100 : values.length - 1;
    for (let label = 0; label <= axisMax; label += interval) {
      const labelX = left + label / (view === 'time' ? axisMax : values.length) * (right - left);
      paint.fillText(view === 'time' ? label + '%' : String(label), labelX - 5, bottom + 16);
    }

    if (!peak) return;
    paint.fillStyle = '#df96b9';
    paint.strokeStyle = '#f3bbd3';
    paint.lineWidth = 1.8;
    if (view === 'time') {
      paint.beginPath();
      for (const [index, value] of values.entries()) {
        const x = left + index / (values.length - 1) * (right - left);
        const y = baseline - value / peak * (baseline - top);
        if (index === 0) paint.moveTo(x, y);
        else paint.lineTo(x, y);
      }
      paint.stroke();
    } else {
      const step = (right - left) / values.length;
      for (const [index, value] of values.entries()) {
        const bar = value / peak * (baseline - top);
        paint.fillRect(left + index * step, baseline - bar, Math.max(1, step * .62), bar);
      }
    }
  }

  function resultRow(entry) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = 'index.html#entry=' + encodeURIComponent(entry.id);
    link.textContent = rippleArchive.display(entry, 'title');
    const detail = document.createElement('p');
    detail.textContent = [rippleArchive.display(entry, 'creator'), rippleLanguage.label(rippleArchive.mediums[entry.medium]), rippleArchive.display(entry, 'platform'), entry.date]
      .filter(value => typeof value === 'string' && value)
      .join(' · ');
    item.append(link, detail);
    return item;
  }

  function refresh() {
    const invalid = Boolean(from.value && to.value && from.value > to.value);
    dateError.hidden = !invalid;
    const dated = Boolean(from.value || to.value);
    const selected = invalid ? [] : entries.filter(entry => {
      if (medium.value && entry.medium !== medium.value) return false;
      if (!dated) return true;
      if (typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) return false;
      return (!from.value || entry.date >= from.value) && (!to.value || entry.date <= to.value);
    });
    selected.sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
    const waves = selected.flatMap(entry => rippleSignal.components(entry));
    signal = Array.from({ length: sampleCount }, (_, index) => rippleSignal.pulse(waves, index / sampleCount));
    const bins = Math.min(sampleCount / 2 - 1, waves.reduce((max, wave) => Math.max(max, Math.ceil(wave.frequency) + 3), 16));
    spectrum = rippleSignal.magnitude(signal, bins);

    count.textContent = selected.length === 0 ? rippleLanguage.text('No matching works', '没有符合条件的作品')
      : selected.length + rippleLanguage.text(selected.length === 1 ? ' work' : ' works', ' 件作品');
    list.replaceChildren(...selected.map(resultRow));
    draw();
  }

  for (const [key, label] of Object.entries(rippleArchive.mediums)) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = rippleLanguage.label(label);
    medium.append(option);
  }
  for (const input of [medium, from, to]) input.addEventListener('input', refresh);
  for (const [name, button] of [['time', timeButton], ['spectrum', spectrumButton]]) {
    button.addEventListener('click', () => {
      view = name;
      timeButton.setAttribute('aria-pressed', String(view === 'time'));
      spectrumButton.setAttribute('aria-pressed', String(view === 'spectrum'));
      draw();
    });
  }
  document.addEventListener('ripple:language', () => {
    for (const option of medium.options) {
      if (option.value) option.textContent = rippleLanguage.label(rippleArchive.mediums[option.value]);
    }
    refresh();
  });
  refresh();
  new ResizeObserver(draw).observe(canvas);
})();
