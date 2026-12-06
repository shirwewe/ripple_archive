const rippleSignal = (() => {
  const fields = [
    ['kind', 'Contribution · 投稿方式', 2, '#eeb7d3'],
    ['title', 'Title · 作品名称', 4, '#f5d0df'],
    ['creator', 'Creator · 创作者', 6, '#d2aad5'],
    ['medium', 'Medium · 创作形式', 8, '#eba4bc'],
    ['url', 'Source · 来源', 10, '#f1c0af'],
    ['story', 'Story · 创作故事', 12, '#e799bc'],
  ];
  const cache = new WeakMap();

  function components(entry) {
    if (cache.has(entry)) return cache.get(entry);
    const waves = fields.flatMap(([key, label, band, color]) => {
      const value = entry[key]?.trim().normalize('NFC');
      if (!value) return [];
      let hash = 2166136261;
      for (const char of value) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
      return [{
        label,
        color,
        amplitude: .45 + (hash % 71) / 100,
        frequency: band + ((hash >>> 8) % 100) / 100,
        phase: ((hash >>> 16) / 65536) * 2 * Math.PI,
      }];
    });
    cache.set(entry, waves);
    return waves;
  }

  function sample(wave, t) {
    return wave.amplitude * Math.sin(2 * Math.PI * wave.frequency * t + wave.phase);
  }

  function sum(waves, t) {
    return waves.reduce((total, wave) => total + sample(wave, t), 0);
  }

  function pulse(waves, progress) {
    if (progress <= 0 || progress >= 1) return 0;
    const envelope = Math.sin(Math.PI * progress) ** 2;
    return sum(waves, progress) * envelope;
  }

  function magnitude(samples, bins) {
    return Array.from({ length: bins + 1 }, (_, frequency) => {
      let cosine = 0;
      let sine = 0;
      for (let index = 0; index < samples.length; index++) {
        const angle = 2 * Math.PI * frequency * index / samples.length;
        cosine += samples[index] * Math.cos(angle);
        sine += samples[index] * Math.sin(angle);
      }
      return Math.hypot(cosine, sine) / samples.length * (frequency === 0 ? 1 : 2);
    });
  }

  return { components, sample, sum, pulse, magnitude };
})();
