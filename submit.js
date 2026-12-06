const form = document.getElementById('submit-ripple');
const feedback = document.getElementById('status');
const preview = document.getElementById('signal-preview');
const paint = preview.getContext('2d');
const localizedOptions = [];
for (const [value, label] of Object.entries(rippleArchive.mediums)) {
  const option = new Option('', value);
  document.getElementById('medium').add(option);
  localizedOptions.push(() => { option.textContent = rippleLanguage.label(label); });
}
for (const record of rippleArchive.entries()) {
  const option = new Option('', record.id);
  document.getElementById('inspired-by').add(option);
  localizedOptions.push(() => { option.textContent = rippleArchive.display(record, 'title'); });
}
function localizeForm() {
  localizedOptions.forEach(update => update());
  feedback.textContent = '';
}
document.addEventListener('ripple:language', localizeForm);
localizeForm();

function formData() {
  return Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
}

function drawPreview() {
  if (!paint) return;
  const waves = rippleSignal.components(formData());
  const trace = Array.from({ length: 501 }, (_, index) => rippleSignal.pulse(waves, index / 500));
  const peak = Math.max(1, ...trace.map(Math.abs));
  const { width, height } = preview;
  paint.clearRect(0, 0, width, height);
  paint.beginPath();
  paint.moveTo(18, height / 2);
  paint.lineTo(width - 18, height / 2);
  paint.strokeStyle = '#714f65';
  paint.lineWidth = 1;
  paint.stroke();
  paint.beginPath();
  trace.forEach((value, index) => {
    const x = 18 + index / 500 * (width - 36);
    const y = height / 2 - value / peak * (height * .39);
    if (index === 0) paint.moveTo(x, y);
    else paint.lineTo(x, y);
  });
  paint.strokeStyle = '#f3bbd3';
  paint.lineWidth = 3;
  paint.stroke();
}

form.addEventListener('input', drawPreview);
form.addEventListener('change', drawPreview);
drawPreview();

form.addEventListener('submit', event => {
  event.preventDefault();
  const data = formData();
  const url = rippleArchive.originalUrl(data.url);
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2);
  const entry = { ...data, id, url };
  if (!rippleArchive.valid(entry) || (data.url && !url)) {
    feedback.textContent = rippleLanguage.text('Enter a title, creator, and story. Links must use HTTP or HTTPS.', '请填写作品名称、作者和故事，链接须以 HTTP 或 HTTPS 开头。');
    return;
  }
  if (location.protocol === 'file:') {
    // File URLs can isolate each page's storage. Pass the entry to the ocean page itself.
    location.assign('index.html#new=' + encodeURIComponent(JSON.stringify(entry)));
  } else if (rippleArchive.save(entry)) {
    location.assign('index.html#ripple=' + encodeURIComponent(id));
  } else {
    feedback.textContent = rippleLanguage.text('This browser could not save your ripple. Your form is still here.', '浏览器无法保存这道波纹，表单内容仍在。');
  }
});
