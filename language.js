const rippleLanguage = (() => {
  const key = 'ripple-archive-language';
  let language = 'en';
  try { if (localStorage.getItem(key) === 'zh') language = 'zh'; } catch {}
  const bindings = [];
  const chinese = /[\u3400-\u9fff]/;

  function text(english, mandarin) {
    return language === 'zh' ? mandarin : english;
  }

  function pair(value) {
    const parts = value.split(/ · | \/ /);
    if (parts.length !== 2 || chinese.test(parts[0]) === chinese.test(parts[1])) return null;
    return chinese.test(parts[0]) ? [parts[1], parts[0]] : parts;
  }

  function label(value) {
    if (typeof value !== 'string') return value;
    const options = pair(value);
    return options ? text(...options) : value;
  }

  for (const element of document.querySelectorAll('[data-zh]')) {
    const english = element.textContent;
    bindings.push(() => { element.textContent = text(english, element.dataset.zh); });
  }
  for (const element of document.querySelectorAll('[aria-label], [placeholder]')) {
    for (const name of ['aria-label', 'placeholder']) {
      const original = element.getAttribute(name);
      if (original && pair(original)) bindings.push(() => element.setAttribute(name, label(original)));
    }
  }
  const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode;
    if (node.parentElement.closest('[data-zh], script, style')) continue;
    const original = node.nodeValue;
    if (!pair(original)) continue;
    if (node.parentElement.tagName === 'OPTION' && !node.parentElement.hasAttribute('value')) {
      node.parentElement.value = original.trim();
    }
    bindings.push(() => { node.nodeValue = label(original).trim(); });
  }
  const pageTitle = document.title;
  const toggle = document.getElementById('language-toggle');

  function apply() {
    document.documentElement.lang = language === 'zh' ? 'zh-Hans' : 'en';
    document.title = label(pageTitle);
    bindings.forEach(update => update());
    toggle.textContent = text('中文', 'English');
    toggle.lang = text('zh-Hans', 'en');
  }

  toggle.addEventListener('click', () => {
    language = language === 'en' ? 'zh' : 'en';
    try { localStorage.setItem(key, language); } catch {}
    apply();
    document.dispatchEvent(new Event('ripple:language'));
  });
  apply();
  return { text, label };
})();
