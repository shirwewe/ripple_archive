const rippleArchive = (() => {
  const mediums = { letter: 'Letter · 来信', art: 'Illustration · 插画', project: 'Fan project · 粉丝企划', animation: 'Animation · 动画', film: 'Video · 视频', essay: 'Essay · 文章', music: 'Music · 音乐', other: 'Other · 其他' };
  const samples = [
    { id: '001', title: '关于喜欢这件事 · On affection', creator: 'Ripple Mail', medium: 'letter', values: 'Affection · 喜欢', story: 'An illustrated letter about what it means to care for someone from afar.' },
    { id: '002', title: '关于信任这件事 · On trust', creator: 'Ripple Mail', medium: 'letter', values: 'Trust · 信任', inspiredBy: '001', story: 'A letter to the little sheep at sea, looking toward the same horizon.' },
    { id: '003', title: '星星邮票 · A stamp for a star', creator: 'Example entry', medium: 'art', values: 'Imagination · 想象', story: 'An imagined stamp for a letter that has a very long way to travel.' },
    { id: '004', title: '生日集 · Birthday collection', creator: 'Example entry', medium: 'project', story: 'An example of fans collecting little notes for a birthday.' },
  ];
  const localized = new Map([["001","On affection","关于喜欢这件事","Ripple Mail","波纹的邮局","一封插画来信，写给在远处牵挂的人。"],["002","On trust","关于信任这件事","Ripple Mail","波纹的邮局","写给海上小羊的一封信，望向同一片地平线。"],["003","A stamp for a star","星星邮票","Example entry","示例作者","为一封要远行的信想象了一枚星星邮票。"],["004","Birthday collection","生日集","Example entry","示例作者","一份虚构的粉丝生日企划，收集大家写下的便笺。"]].map(([id, titleEn, titleZh, creatorEn, creatorZh, storyZh]) =>
    [id, { title: [titleEn, titleZh], creator: [creatorEn, creatorZh], story: [samples.find(record => record.id === id).story, storyZh] }],
  ));
  // Fictional fixtures, kept separate from visitor submissions.
  const motifs = [
    ['First light', '初光', 'Hope', '希望', 'a pale line of light on the horizon'],
    ['Paper boats', '纸船', 'Trust', '信任', 'a paper boat heading out of the harbor'],
    ['After the rain', '雨后', 'Patience', '耐心', 'a street reflecting the sky after rain'],
    ['Letter at dusk', '黄昏来信', 'Affection', '喜欢', 'a letter left beside a window at dusk'],
    ['Pink hour', '粉色时刻', 'Joy', '喜悦', 'the few minutes when the sky turns pink'],
    ['On the way home', '回家的路上', 'Belonging', '归属', 'the quiet stretch of a late train ride'],
    ['Borrowed stars', '借来的星星', 'Imagination', '想象', 'small constellations drawn in the margin'],
    ['The tide returns', '潮水归来', 'Perseverance', '坚持', 'water returning to a shore it knows'],
    ['A quieter day', '安静的一天', 'Care', '关怀', 'a morning with no plans and the window open'],
    ['Little echoes', '小小回声', 'Friendship', '友情', 'different voices sharing the same room'],
    ['Before sunrise', '日出以前', 'Courage', '勇气', 'the first step on a road in the dark'],
    ['Ways to grow', '慢慢长大', 'Growth', '成长', 'the changes you only notice looking back'],
  ];
  const formats = [
    ['letter', 'a letter', '来信'], ['art', 'an illustration', '插画'], ['project', 'a fan project', '企划'],
    ['animation', 'an animation', '动画'], ['film', 'a short video', '视频'], ['essay', 'an essay', '文章'],
    ['music', 'a piece of music', '音乐'], ['other', 'a handmade keepsake', '手作'],
  ];
  const platforms = ['小红书 / RedNote', '微博 / Weibo', 'Instagram', '哔哩哔哩 / Bilibili', 'TikTok'];
  motifs.forEach(([title, titleZh, theme, themeZh, detail], group) => {
    formats.forEach(([medium, format, formatZh], index) => {
      const number = 5 + group * formats.length + index;
      const id = String(number).padStart(3, '0');
      localized.set(id, {
        title: [title + ' · ' + formats[index][0][0].toUpperCase() + formats[index][0].slice(1), titleZh + ' · ' + formatZh],
        creator: ['Demo creator ' + id, '示例作者 ' + id],
        story: ['A fictional archive entry for ' + format + ' inspired by ' + detail + '.', '以「' + titleZh + '」为灵感的虚构' + formatZh + '作品。'],
      });
      samples.push({
        id,
        title: titleZh + ' · ' + formatZh + ' / ' + title,
        creator: 'Demo creator ' + id + ' · 示例作者',
        medium,
        story: 'A fictional archive entry for ' + format + ' inspired by ' + detail + '.',
        date: new Date(Date.UTC(2025, 0, 1 + group * 35 + index * 3)).toISOString().slice(0, 10),
        platform: platforms[(group * 2 + index) % platforms.length],
        values: theme + ' · ' + themeZh,
        inspiredBy: index === 0 ? String(group % 4 + 1).padStart(3, '0') : String(number - 1).padStart(3, '0'),
      });
    });
  });
  const storageKey = 'ripple-archive-demo-v1';

  function valid(entry) {
    return entry && ['id', 'title', 'creator', 'story', 'medium'].every(key => typeof entry[key] === 'string' && entry[key].trim())
      && Object.hasOwn(mediums, entry.medium);
  }

  function localEntries() {
    try {
      const entries = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(entries) ? entries.filter(valid) : [];
    } catch { return []; }
  }

  function originalUrl(value) {
    try {
      const url = new URL(value);
      if (['http:', 'https:'].includes(url.protocol)) return url.href;
    } catch {}
    return '';
  }

  function save(entry) {
    if (!valid(entry)) return false;
    const entries = localEntries();
    if (entries.some(saved => saved.id === entry.id)) return true;
    try {
      localStorage.setItem(storageKey, JSON.stringify([...entries, entry]));
      return true;
    } catch { return false; }
  }

  function display(entry, field) {
    const sample = localized.get(entry.id);
    if (sample?.[field]) return rippleLanguage.text(...sample[field]);
    if (field === 'platform' || (sample && field === 'values')) return rippleLanguage.label(entry[field]);
    return entry[field];
  }

  return { mediums, originalUrl, valid, save, display, entries: () => [...samples, ...localEntries()] };
})();
