(() => {
  const ocean = document.getElementById('ocean');
  const canvas = document.getElementById('water');
  const markers = document.getElementById('ripple-markers');
  const toggle = document.getElementById('motion-toggle');
  const paint = canvas.getContext('2d');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const seeds = [[.5, .55], [.36, .74], [.81, .63], [.72, .24]];
  const samples = 512;
  const emissionDuration = 14; // Seconds for the normalized entry signal.
  const speed = .045;
  let sources = [];
  let time = 0;
  let paused = preference.matches;
  let frameId;
  let lastTime;
  let size;
  let pixels;
  let heights;
  let surfaceTexture;

  function position(index) {
    return seeds[index] ?? [.1 + .8 * ((index * .618034) % 1), .2 + .64 * ((index * .414214) % 1)];
  }

  function open(source) {
    ocean.dispatchEvent(new CustomEvent('ripple:open', { detail: source.entry }));
  }

  function add(entry, start = 0) {
    if (sources.some(source => source.entry.id === entry.id)) return;
    const [x, y] = position(sources.length);
    const waves = rippleSignal.components(entry);
    const profile = Float32Array.from({ length: samples + 1 }, (_, index) => (
      rippleSignal.pulse(waves, index / samples)
    ));
    const source = { entry, x, y, start, profile };
    sources.push(source);

    const marker = document.createElement('button');
    marker.className = 'ripple-marker';
    marker.type = 'button';
    marker.style.left = x * 100 + '%';
    marker.style.top = y * 100 + '%';
    marker.setAttribute('aria-label', rippleArchive.display(entry, 'title'));
    const caption = document.createElement('span');
    caption.textContent = rippleArchive.display(entry, 'title');
    marker.append(caption);
    marker.addEventListener('click', () => open(source));
    source.marker = marker;
    source.caption = caption;
    marker.hidden = true;
    markers.append(marker);
  }

  function measure() {
    if (!paint) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    // Bound the per-frame work as the local archive grows.
    const scale = Math.min(.26, 245 / Math.max(width, height), Math.sqrt(315000 / (width * height * Math.min(12, Math.max(1, sources.length)))));
    const columns = Math.max(1, Math.round(width * scale));
    const rows = Math.max(1, Math.round(height * scale));
    canvas.width = columns;
    canvas.height = rows;
    const unit = Math.min(columns, rows);
    size = { columns, rows, unit };
    pixels = paint.createImageData(columns, rows);
    heights = new Float32Array(columns * rows);
    surfaceTexture = makeSurfaceTexture(size);
    for (const source of sources) {
      source.distances = null;
      source.travelTime = Math.hypot(Math.max(source.x, 1 - source.x) * columns,
        Math.max(source.y, 1 - source.y) * rows) / unit / speed;
    }
    draw();
  }

  function distanceMap(source) {
    if (!source.distances) {
      const { columns, rows, unit } = size;
      source.distances = new Float32Array(columns * rows);
      for (let i = 0; i < source.distances.length; i++) {
        source.distances[i] = Math.hypot(i % columns - source.x * columns, Math.floor(i / columns) - source.y * rows) / unit;
      }
    }
    return source.distances;
  }

  function level(source, distance) {
    // A point on the water receives the source signal after a distance-dependent delay.
    const progress = (time - source.start - distance / speed) / emissionDuration;
    if (progress <= 0 || progress >= 1) return 0;
    const sample = progress * samples;
    const index = Math.floor(sample);
    const height = source.profile[index] + (source.profile[index + 1] - source.profile[index]) * (sample - index);
    return .58 * height / (1 + 3.8 * distance + 8 * distance * distance);
  }

  function makeSurfaceTexture({ columns, rows, unit }) {
    const count = columns * rows;
    const sky = new Float32Array(count);
    const clouds = new Float32Array(count);
    const afterglow = new Float32Array(count);
    const roughnessX = new Float32Array(count);
    const roughnessY = new Float32Array(count);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = row * columns + column;
        const x = column / unit;
        const y = row / unit;
        const across = column / columns;
        const down = row / rows;
        const cloudY = down + .034 * Math.sin(across * 10 + 1) + .012 * Math.sin(x * 28 - y * 3);
        const distance = (across - .57) * 2;
        const light = Math.exp(-2.7 * distance ** 2);

        // Stretched cloud banks reflected in the water, viewed from above.
        const lowerCloud = Math.exp(-((cloudY - .41) ** 2) / .0033) * light;
        const upperCloud = Math.exp(-((cloudY - .24) ** 2) / .0021)
          * Math.exp(-((across - .34) ** 2) / .105);
        const strands = .66 + .23 * Math.sin(cloudY * 114 + x * 3.8) + .11 * Math.sin(cloudY * 217 - x * 5);
        clouds[index] = (.69 * lowerCloud + .43 * upperCloud) * strands;
        afterglow[index] = light * Math.exp(-((cloudY - .49) ** 2) / .008);
        sky[index] = .43 * light + .57 * (1 - down);
        const crossing = Math.sin(83 * x + 122 * y + .8 * Math.sin(19 * x - 12 * y));
        roughnessX[index] = .006 * crossing + .004 * Math.sin(149 * x - 71 * y);
        roughnessY[index] = .01 * crossing + .005 * Math.sin(62 * x + 173 * y);
      }
    }
    return { sky, clouds, afterglow, roughnessX, roughnessY };
  }

  function draw() {
    if (!size) return;
    const { columns, rows, unit } = size;
    const { sky, clouds, afterglow, roughnessX, roughnessY } = surfaceTexture;
    const data = pixels.data;
    const active = sources.filter(source => {
      const emitting = time >= source.start && time < source.start + emissionDuration;
      const hidden = !emitting && document.activeElement !== source.marker;
      if (source.marker.hidden !== hidden) source.marker.hidden = hidden;
      const audible = time >= source.start && time < source.start + emissionDuration + source.travelTime;
      if (!audible) source.distances = null;
      return audible;
    });

    // Sum the physical height first, then light the slopes of the combined surface.
    heights.fill(0);
    for (const source of active) {
      const distances = distanceMap(source);
      for (let i = 0; i < heights.length; i++) heights[i] += level(source, distances[i]);
    }

    const slopeScale = .021 * unit;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const i = row * columns + column;
        const left = column > 0 ? i - 1 : i;
        const right = column < columns - 1 ? i + 1 : i;
        const up = row > 0 ? i - columns : i;
        const down = row < rows - 1 ? i + columns : i;
        const nx = (heights[left] - heights[right]) * (left === i || right === i ? slopeScale : slopeScale / 2) + roughnessX[i];
        const ny = (heights[up] - heights[down]) * (up === i || down === i ? slopeScale : slopeScale / 2) + roughnessY[i];
        const normalScale = 1 / Math.sqrt(1 + nx * nx + ny * ny);
        // The halfway vector between the overhead viewer and light from the upper left.
        const facingLight = Math.max(0, Math.min(1, (.951 - .18 * nx - .25 * ny) * normalScale));
        const facingSky = Math.max(0, Math.min(1, .5 - .6 * (nx + ny) * normalScale));
        // Slopes in the passing wave bend the reflected bands of color.
        const reflectedRow = Math.max(0, Math.min(rows - 1, row + Math.round(ny * rows * .065)));
        const reflected = reflectedRow * columns + column;
        const rose = clouds[reflected] * (.7 + .3 * facingSky);
        const peach = afterglow[reflected] * (.65 + .35 * facingSky);
        const highlight = facingLight ** 44 * (.38 + .4 * sky[i] + .34 * afterglow[i]);
        const offset = i * 4;
        data[offset] = 8 + 13 * sky[i] + 10 * facingSky + 63 * rose + 28 * peach + 99 * highlight;
        data[offset + 1] = 11 + 13 * sky[i] + 8 * facingSky + 20 * rose + 12 * peach + 69 * highlight;
        data[offset + 2] = 26 + 26 * sky[i] + 13 * facingSky + 44 * rose + 14 * peach + 91 * highlight;
        data[offset + 3] = 255;
      }
    }
    paint.putImageData(pixels, 0, 0);
  }

  canvas.addEventListener('click', event => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const unit = Math.min(width, height);
    let best;
    let bestLevel = .025;
    for (const source of sources) {
      const distance = Math.hypot(event.clientX - left - source.x * width, event.clientY - top - source.y * height) / unit;
      const strength = Math.abs(level(source, distance));
      if (strength > bestLevel) {
        best = source;
        bestLevel = strength;
      }
    }
    if (best) open(best);
  });

  function tick(now) {
    if (lastTime === undefined) lastTime = now;
    const elapsed = now - lastTime;
    if (elapsed >= 45) {
      time += Math.min(elapsed, 90) / 1000;
      lastTime = now;
      draw();
    }
    frameId = requestAnimationFrame(tick);
  }

  function syncMotion() {
    cancelAnimationFrame(frameId);
    lastTime = undefined;
    toggle.textContent = paused ? rippleLanguage.text('Play water motion', '播放波纹')
      : rippleLanguage.text('Pause water motion', '暂停波纹');
    if (!paused && paint) frameId = requestAnimationFrame(tick);
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    syncMotion();
  });
  preference.addEventListener('change', event => {
    paused = event.matches;
    syncMotion();
  });
  ocean.addEventListener('ripple:entries', event => {
    event.detail.records.forEach((entry, index) => {
      const startsAt = event.detail.preview && index === 0 ? time - 4 : Infinity;
      add(entry, startsAt);
    });
    ocean.classList.toggle('many-ripples', sources.length > 24);
    measure();
  });
  ocean.addEventListener('ripple:position', event => {
    const source = sources.find(existing => existing.entry.id === event.detail.entry?.id);
    event.detail.position = source ? [source.x, source.y] : position(sources.length);
  });
  ocean.addEventListener('ripple:impact', event => {
    if (!event.detail.entry) return;
    const source = sources.find(existing => existing.entry.id === event.detail.entry.id);
    if (source) source.start = time;
    else add(event.detail.entry, time);
    measure();
  });
  document.addEventListener('ripple:language', () => {
    for (const source of sources) {
      const title = rippleArchive.display(source.entry, 'title');
      source.marker.setAttribute('aria-label', title);
      source.caption.textContent = title;
    }
    syncMotion();
  });
  new ResizeObserver(measure).observe(canvas);
  syncMotion();
})();
