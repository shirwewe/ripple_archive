const rippleWaveSequence = (() => {
  const limit = value => Math.max(0, Math.min(1, value));
  const ease = value => limit(value) ** 2 * (3 - 2 * limit(value));
  const mix = (a, b, progress) => a + (b - a) * progress;

  function create(waves) {
    const revealGap = 360;
    const traceTime = 1150;
    const joinGap = 550;
    const joinTime = 1050;
    const stack = traceTime + revealGap * (waves.length - 1) + 320;
    const spectrumStart = stack + joinGap * (waves.length - 1) + joinTime + 380;
    const wrap = spectrumStart + 1400;
    const duration = wrap + 1020;
    const points = 512;
    const components = waves.map(wave => Array.from({ length: points + 1 }, (_, index) => (
      rippleSignal.pulse([wave], index / points)
    )));
    const combined = components[0].map((_, index) => components.reduce((sum, row) => sum + row[index], 0));
    const peak = Math.max(1, ...combined.map(Math.abs));
    const bins = rippleSignal.magnitude(combined.slice(0, -1), 16);
    const spectrumPeak = Math.max(.01, ...bins);

    function line(paint, color, opacity, length, at) {
      paint.save();
      paint.globalAlpha = limit(opacity);
      paint.strokeStyle = color;
      paint.lineWidth = 1.5;
      paint.beginPath();
      for (let index = 0; index < length; index++) {
        const [x, y] = at(index);
        if (index === 0) paint.moveTo(x, y);
        else paint.lineTo(x, y);
      }
      paint.stroke();
      paint.restore();
    }

    function draw(paint, elapsed, width, height, destination) {
      const x = width / 2;
      const y = height * .57;
      const halfWidth = width * .41;
      const amplitude = Math.min(61, height * .085);
      const left = x - halfWidth;

      if (elapsed < spectrumStart) {
        const joins = waves.map((_, index) => ease((elapsed - stack - joinGap * index) / joinTime));
        const spacing = Math.min(42, height * .37 / waves.length);
        waves.forEach((wave, index) => {
          const reveal = ease((elapsed - revealGap * index) / traceTime);
          const join = joins[index];
          if (!reveal || join === 1) return;
          const baseline = mix(height * .23 + index * spacing, y, join);
          const opacity = .88 * (1 - join) * ease(reveal * 3);
          line(paint, wave.color, opacity, 161, point => {
            const phase = point / 160 * reveal;
            return [left + phase * 2 * halfWidth, baseline - rippleSignal.sample(wave, phase) * Math.min(13, spacing * .25)];
          });
          paint.save();
          paint.globalAlpha = opacity;
          paint.fillStyle = wave.color;
          paint.font = '12px system-ui, sans-serif';
          paint.fillText(rippleLanguage.label(wave.label), left, baseline - 12);
          paint.restore();
        });
        if (elapsed > stack) {
          line(paint, '#ffe1ee', joins[0], combined.length, index => {
            const sample = components.reduce((sum, row, waveIndex) => sum + joins[waveIndex] * row[index], 0);
            return [left + index / points * 2 * halfWidth, y - sample / peak * amplitude];
          });
        }
        return elapsed < stack ? rippleLanguage.text('Individual waves', '各自的波形')
          : rippleLanguage.text('The waves add together', '波形相加');
      }

      if (elapsed < wrap) {
        const since = elapsed - spectrumStart;
        const opacity = ease(since / 330) * (1 - ease((since - 1000) / 400));
        line(paint, '#ffe1ee', 1 - opacity * .8, combined.length, index => (
          [left + index / points * 2 * halfWidth, y - combined[index] / peak * amplitude]
        ));
        paint.save();
        paint.globalAlpha = opacity;
        const binWidth = halfWidth * 2 / bins.length;
        bins.forEach((value, index) => {
          const size = amplitude * 1.7 * value / spectrumPeak;
          const gradient = paint.createLinearGradient(0, y - size - 1, 0, y + 1);
          gradient.addColorStop(0, '#f6c6dc');
          gradient.addColorStop(1, '#b96f9b36');
          paint.fillStyle = gradient;
          paint.fillRect(left + (index + .18) * binWidth, y - size, binWidth * .64, size);
        });
        paint.restore();
        return rippleLanguage.text('Fourier spectrum', '傅里叶频谱');
      }

      const fold = ease((elapsed - wrap) / (duration - wrap));
      const centerX = mix(x, destination.x, fold);
      const centerY = mix(y, destination.y, fold);
      const radius = mix(Math.min(38, halfWidth * .36), destination.radius, fold);
      line(paint, '#ffe1ee', 1 - ease((fold - .7) / .3), combined.length, index => {
        const progress = index / points;
        const latitude = (progress - .5) * Math.PI;
        const longitude = progress * Math.PI * 18 + fold;
        const value = combined[index] / peak;
        const r = radius * (1 + value * .14);
        const horizontal = r * Math.cos(latitude) * Math.cos(longitude);
        const vertical = r * (Math.sin(latitude) * .91 - Math.cos(latitude) * Math.sin(longitude) * .42);
        return [
          mix(left + progress * 2 * halfWidth, centerX + horizontal, fold),
          mix(y - value * amplitude, centerY + vertical, fold),
        ];
      });
      return rippleLanguage.text('The signal gathers into a drop', '信号凝成一滴水');
    }

    return { duration, draw };
  }

  return { create };
})();
