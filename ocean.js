(() => {
  const ocean = document.getElementById('ocean');
  const surface = document.getElementById('water-surface');
  const message = document.getElementById('ocean-message');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = surface.getContext('2d');
  let frameId;

  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => clamp(value) ** 2 * (3 - 2 * clamp(value));
  const mix = (a, b, t) => a + (b - a) * t;

  function stroke(points, color, opacity = 1, glow = 0) {
    scene.save();
    scene.globalAlpha = clamp(opacity);
    scene.strokeStyle = color;
    scene.shadowColor = color;
    scene.shadowBlur = glow;
    scene.lineWidth = 1.2;
    scene.beginPath();
    points.forEach(([x, y], index) => index ? scene.lineTo(x, y) : scene.moveTo(x, y));
    scene.stroke();
    scene.restore();
  }

  function waterDrop(x, contactY, radiusX, radiusY, opacity = 1) {
    const y = contactY - radiusY;
    scene.save();
    scene.globalAlpha = opacity;
    scene.beginPath();
    scene.moveTo(x, y - radiusY);
    scene.bezierCurveTo(x + radiusX * .64, y - radiusY * 1.02, x + radiusX * 1.06, y - radiusY * .14, x + radiusX, y + radiusY * .25);
    scene.bezierCurveTo(x + radiusX * .94, contactY, x + radiusX * .36, contactY, x, contactY);
    scene.bezierCurveTo(x - radiusX * .45, contactY, x - radiusX, contactY, x - radiusX, y + radiusY * .18);
    scene.bezierCurveTo(x - radiusX, y - radiusY * .36, x - radiusX * .55, y - radiusY * .98, x, y - radiusY);
    scene.closePath();

    const water = document.getElementById('water');
    scene.save();
    scene.clip();
    if (water?.width && water.clientWidth && water.clientHeight) {
      const ratioX = water.width / water.clientWidth;
      const ratioY = water.height / water.clientHeight;
      const sourceWidth = Math.min(water.width, radiusX * 4 * ratioX);
      const sourceHeight = Math.min(water.height, radiusY * 4 * ratioY);
      const sourceX = Math.max(0, Math.min(water.width - sourceWidth, (x - radiusX * 2) * ratioX));
      const sourceY = Math.max(0, Math.min(water.height - sourceHeight, (y - radiusY) * ratioY));
      scene.drawImage(water, sourceX, sourceY, sourceWidth, sourceHeight, x - radiusX, y - radiusY, radiusX * 2, radiusY * 2);
    }
    const glass = scene.createLinearGradient(x - radiusX, y - radiusY, x + radiusX, contactY);
    glass.addColorStop(0, 'rgba(255, 229, 240, .68)');
    glass.addColorStop(.28, 'rgba(166, 93, 126, .15)');
    glass.addColorStop(.64, 'rgba(19, 20, 49, .43)');
    glass.addColorStop(1, 'rgba(237, 166, 192, .58)');
    scene.fillStyle = glass;
    scene.fillRect(x - radiusX, y - radiusY, radiusX * 2, radiusY * 2);
    scene.restore();

    scene.strokeStyle = 'rgba(255, 203, 226, .5)';
    scene.lineWidth = .85;
    scene.stroke();
    scene.beginPath();
    scene.ellipse(x - radiusX * .38, y - radiusY * .42, radiusX * .33, Math.max(.65, radiusY * .1), -.72, 0, Math.PI * 2);
    scene.fillStyle = 'rgba(255, 244, 250, .72)';
    scene.fill();
    scene.restore();
  }

  // A slightly uneven sheet pulls away from the impact, then collapses into the sea.
  function crown(x, y, age, scale) {
    const height = 14 * Math.sin(Math.PI * age ** .72) * scale;
    const radius = (2 + 21 * age ** .72) * scale;
    const rim = [];
    const base = [];
    for (let index = 0; index <= 64; index++) {
      const bearing = index / 64 * Math.PI * 2;
      const points = 1 + .22 * Math.sin(bearing * 7 + .6) + .1 * Math.sin(bearing * 11);
      const depth = Math.sin(bearing);
      const spread = radius * (1 + .09 * Math.sin(bearing * 5));
      rim.push([x + spread * Math.cos(bearing), y + spread * .61 * depth - height * points]);
      base.push([x + spread * .64 * Math.cos(bearing), y + spread * .38 * depth]);
    }

    // Paint the back wall before the front so the cavity reads as an open crown.
    for (const [start, end, facing] of [[32, 64, .55], [0, 32, 1]]) {
      scene.save();
      scene.globalAlpha = (1 - age) * facing;
      const sheen = scene.createLinearGradient(x, y - height - radius, x, y + radius);
      sheen.addColorStop(0, 'rgba(222, 172, 197, .45)');
      sheen.addColorStop(.53, 'rgba(127, 66, 96, .21)');
      sheen.addColorStop(1, 'rgba(54, 21, 43, .46)');
      scene.fillStyle = sheen;
      scene.beginPath();
      scene.moveTo(...rim[start]);
      for (let index = start + 1; index <= end; index++) scene.lineTo(...rim[index]);
      for (let index = end; index >= start; index--) scene.lineTo(...base[index]);
      scene.closePath();
      scene.fill();
      scene.restore();
      stroke(rim.slice(start, end + 1), '#e5afc7', .55 * (1 - age) * facing, 1);
    }
  }

  function splash(x, y, elapsed, scale) {
    const crownAge = clamp((elapsed - 35) / 620);
    if (crownAge > 0 && crownAge < 1) crown(x, y, crownAge, scale);

    for (let index = 0; index < 19; index++) {
      const launch = 55 + index % 5 * 31;
      if (elapsed < launch) continue;
      const seconds = (elapsed - launch) / 2240;
      const bearing = index * 2.39996 + .17 * Math.sin(index * 2.1);
      const spray = 24 + index % 5 * 17;
      const liftSpeed = 47 + index % 7 * 16;
      const lift = liftSpeed * seconds - 240 * seconds ** 2;
      if (lift <= 0) continue;
      const spread = (4 + spray * seconds) * scale;
      const beadX = x + spread * Math.cos(bearing);
      const beadY = y + spread * .61 * Math.sin(bearing) - lift * scale;
      const radius = (.75 + index % 4 * .33) * scale;
      const horizontalSpeed = spray * Math.cos(bearing);
      const verticalSpeed = spray * .61 * Math.sin(bearing) - liftSpeed + 480 * seconds;
      const stretch = 1 + Math.min(.75, Math.hypot(horizontalSpeed, verticalSpeed) / 150);
      const rotation = Math.atan2(verticalSpeed, horizontalSpeed);
      const opacity = smooth((elapsed - launch) / 33) * smooth((liftSpeed / 240 - seconds) / .08);
      const refraction = scene.createRadialGradient(
        beadX - radius * .38, beadY - radius * .5, 0,
        beadX, beadY, radius * stretch,
      );
      refraction.addColorStop(0, 'rgba(255, 236, 245, .98)');
      refraction.addColorStop(.26, 'rgba(220, 160, 189, .61)');
      refraction.addColorStop(.57, 'rgba(69, 24, 51, .49)');
      refraction.addColorStop(.84, 'rgba(124, 60, 91, .32)');
      refraction.addColorStop(1, 'rgba(226, 164, 196, .62)');

      scene.save();
      scene.globalAlpha = opacity;
      scene.fillStyle = refraction;
      scene.strokeStyle = 'rgba(249, 199, 222, .55)';
      scene.lineWidth = .55;
      scene.beginPath();
      scene.ellipse(beadX, beadY, radius * stretch, radius, rotation, 0, Math.PI * 2);
      scene.fill();
      scene.stroke();
      scene.restore();
    }
  }

  function contactRing(x, y, elapsed, scale) {
    const progress = clamp(elapsed / 950);
    const radius = (6 + 58 * progress) * scale;
    const opacity = (1 - progress) ** 1.8;
    scene.save();
    scene.lineWidth = 1.2;
    for (const [offset, color, strength] of [[0, '#ffe3e6', .76], [2.5, '#271d41', .58]]) {
      scene.strokeStyle = color;
      scene.globalAlpha = strength * opacity;
      scene.beginPath();
      scene.ellipse(x, y, radius + offset, radius + offset, 0, 0, Math.PI * 2);
      scene.stroke();
    }
    scene.restore();
  }

  function play({ entry }) {
    const target = { entry };
    ocean.dispatchEvent(new CustomEvent('ripple:position', { detail: target }));
    const [targetX, targetY] = target.position ?? [.5, .68];
    const messageText = () => rippleArchive.display(entry, 'title') + (entry.sessionOnly
      ? rippleLanguage.text(' · Saved for this visit only', ' · 仅在本次访问中保留')
      : rippleLanguage.text(' · In the ocean', ' · 波纹已入海'));
    const reduced = reducedMotion.matches;
    let landedAt;

    function land(now) {
      if (landedAt !== undefined) return;
      landedAt = now;
      ocean.dispatchEvent(new CustomEvent('ripple:impact', { detail: { entry } }));
      message.textContent = messageText();
      ocean.classList.remove('is-playing');
    }

    cancelAnimationFrame(frameId);
    if (!scene || reduced) {
      land(performance.now());
      return;
    }
    const waves = rippleSignal.components(entry);
    const sequence = waves.length ? rippleWaveSequence.create(waves) : null;
    const assemblyTime = sequence?.duration ?? 0;
    const fallDuration = 1360;
    const splashDuration = 1720;
    let started;
    function render(now) {
      started ??= now;
      const { width, height } = surface.getBoundingClientRect();
      if (!width || !height) {
        land(now);
        return;
      }
      const pixelRatio = Math.min(devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * pixelRatio);
      const pixelHeight = Math.round(height * pixelRatio);
      if (surface.width !== pixelWidth || surface.height !== pixelHeight) {
        surface.width = pixelWidth;
        surface.height = pixelHeight;
      }
      scene.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      scene.clearRect(0, 0, width, height);

      const x = width * targetX;
      const y = height * targetY;
      const dropRadius = Math.min(22, Math.max(12, width * .024));
      const scale = Math.min(1.8, Math.max(1.05, dropRadius / 11));
      const elapsed = now - started;
      const release = Math.max(dropRadius * 2, y - Math.min(220, height * .28));
      const travel = clamp((elapsed - assemblyTime) / fallDuration);
      if (reducedMotion.matches) {
        land(now);
        return;
      }
      if (elapsed < assemblyTime) {
        message.textContent = sequence.draw(scene, elapsed, width, height, {
          x, y: release - dropRadius, radius: dropRadius,
        });
        const blend = smooth((elapsed - assemblyTime + 275) / 275);
        if (blend > 0) waterDrop(x, release, dropRadius, dropRadius, blend);
      } else if (travel < 1) {
        message.textContent = rippleLanguage.text('Into the ocean', '落入海中');
        const lowerEdge = mix(release, y, travel ** 2);
        waterDrop(x, lowerEdge, dropRadius * mix(1, .91, travel), dropRadius * mix(1, 1.24, travel));
      } else {
        land(now);
        const elapsed = now - landedAt;
        if (elapsed >= splashDuration) return;
        contactRing(x, y, elapsed, scale);
        if (elapsed < 240) {
          const compression = smooth(elapsed / 240);
          waterDrop(x, y + compression * 2, dropRadius * (1 + compression * .7),
            dropRadius * mix(1.24, .12, compression), 1 - compression);
        }
        splash(x, y, elapsed, scale);
      }
      frameId = requestAnimationFrame(render);
    }
    message.textContent = '';
    ocean.classList.add('is-playing');
    frameId = requestAnimationFrame(render);
  }

  ocean.addEventListener('ripple:drop', event => play(event.detail));
})();
