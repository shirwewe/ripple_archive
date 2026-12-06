(() => {
  const ocean = document.getElementById('ocean');
  const dialog = document.getElementById('entry');
  const entries = rippleArchive.entries();
  const incoming = new URLSearchParams(location.hash.slice(1));
  let arrival = entries.find(record => record.id === incoming.get('ripple'));
  let selected;
  let noticeTimer;
  ocean.addEventListener('ripple:impact', () => {
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { document.getElementById('ocean-message').textContent = ''; }, 4200);
  });

  if (incoming.has('new') && location.protocol === 'file:') {
    try {
      const record = JSON.parse(incoming.get('new'));
      if (rippleArchive.valid(record)) {
        arrival = record;
        if (!entries.some(existing => existing.id === record.id)) entries.push(record);
        if (!rippleArchive.save(record)) arrival = { ...record, sessionOnly: true };
      }
    } catch {}
  }

  function show(record) {
    selected = record;
    document.getElementById('entry-medium').textContent = rippleLanguage.label(rippleArchive.mediums[record.medium]);
    document.getElementById('entry-title').textContent = rippleArchive.display(record, 'title');
    document.getElementById('entry-creator').textContent = rippleArchive.display(record, 'creator');
    document.getElementById('entry-story').textContent = rippleArchive.display(record, 'story');
    document.getElementById('entry-attribution').textContent = [
      rippleArchive.display(record, 'platform'),
      record.date,
      rippleArchive.display(record, 'values'),
    ].filter(value => typeof value === 'string' && value.trim()).join(' / ');
    document.getElementById('passport-status').textContent = '';
    const link = document.getElementById('entry-link');
    const url = rippleArchive.originalUrl(record.url);
    link.hidden = !url;
    if (url) link.href = url;
    else link.removeAttribute('href');

    const inspiration = document.getElementById('entry-inspiration');
    const source = entries.find(existing => existing.id === record.inspiredBy && existing.id !== record.id);
    inspiration.hidden = !source;
    if (source) {
      inspiration.textContent = rippleLanguage.text('Inspired by ', '灵感来自：') + rippleArchive.display(source, 'title');
      inspiration.href = '#entry=' + encodeURIComponent(source.id);
    } else {
      inspiration.removeAttribute('href');
    }
    if (!dialog.open) dialog.showModal();
  }

  document.getElementById('download-passport').addEventListener('click', () => {
    if (selected && !ripplePassport.download(selected)) {
      document.getElementById('passport-status').textContent = rippleLanguage.text('Could not create the passport.', '暂时无法生成波纹护照。');
    }
  });
  ocean.addEventListener('ripple:open', event => show(event.detail));
  document.getElementById('replay-ripple').addEventListener('click', () => {
    if (!selected) return;
    dialog.close();
    playDrop(selected);
  });

  function openLinkedEntry() {
    const id = new URLSearchParams(location.hash.slice(1)).get('entry');
    const record = entries.find(existing => existing.id === id);
    if (record) show(record);
  }

  if (incoming.has('new') || incoming.has('ripple')) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  }

  ocean.dispatchEvent(new CustomEvent('ripple:entries', {
    detail: { records: entries.filter(record => record.id !== arrival?.id), preview: !arrival },
  }));
  function playDrop(record) {
    clearTimeout(noticeTimer);
    ocean.dispatchEvent(new CustomEvent('ripple:drop', { detail: { title: record.title, entry: record } }));
  }
  if (arrival) {
    playDrop(arrival);
  } else {
    openLinkedEntry();
  }
  document.addEventListener('ripple:language', () => {
    document.getElementById('ocean-message').textContent = '';
    if (selected && dialog.open) show(selected);
  });
  window.addEventListener('hashchange', openLinkedEntry);
})();
