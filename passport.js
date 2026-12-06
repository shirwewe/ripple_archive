const ripplePassport = (() => {
  function fitText(paint, text, maximum) {
    if (paint.measureText(text).width <= maximum) return text;
    const letters = Array.from(text);
    while (letters.length && paint.measureText(letters.join('') + '…').width > maximum) letters.pop();
    return letters.join('') + '…';
  }

  function download(entry) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const paint = canvas.getContext('2d');
    if (!paint) return false;
    const sky = paint.createLinearGradient(0, 0, 840, 1080);
    sky.addColorStop(0, '#4a263e');
    sky.addColorStop(1, '#1b101b');
    paint.fillStyle = sky;
    paint.fillRect(0, 0, 1080, 1080);
    paint.strokeStyle = '#9d6b85';
    paint.lineWidth = 2;
    paint.strokeRect(46, 46, 988, 988);

    paint.fillStyle = '#e0b6cc';
    paint.font = '30px system-ui, sans-serif';
    paint.fillText(rippleLanguage.text('RIPPLE PASSPORT', '波纹护照'), 90, 140);
    paint.font = '23px system-ui, sans-serif';
    paint.fillText(rippleLanguage.text('RIPPLE ', '波纹 ') + entry.id, 90, 199);

    paint.fillStyle = '#f8edf2';
    paint.font = 'bold 62px Georgia, "Microsoft YaHei", serif';
    paint.fillText(fitText(paint, rippleArchive.display(entry, 'title'), 900), 90, 331);
    paint.fillStyle = '#f0bfd5';
    paint.font = '34px system-ui, sans-serif';
    paint.fillText(fitText(paint, rippleArchive.display(entry, 'creator'), 900), 90, 401);

    const waves = rippleSignal.components(entry);
    const trace = Array.from({ length: 481 }, (_, index) => rippleSignal.pulse(waves, index / 480));
    const peak = Math.max(1, ...trace.map(Math.abs));
    paint.beginPath();
    trace.forEach((value, index) => {
      const x = 90 + index / 480 * 900;
      const y = 563 - value / peak * 95;
      if (index === 0) paint.moveTo(x, y);
      else paint.lineTo(x, y);
    });
    paint.strokeStyle = '#f3bbd3';
    paint.lineWidth = 4;
    paint.stroke();

    const details = [rippleLanguage.label(rippleArchive.mediums[entry.medium]), rippleArchive.display(entry, 'platform'), rippleArchive.display(entry, 'values')].filter(Boolean);
    paint.fillStyle = '#e8c8da';
    paint.font = '31px system-ui, sans-serif';
    details.forEach((detail, index) => {
      paint.fillText(fitText(paint, detail, 900), 90, 738 + index * 56);
    });
    paint.fillStyle = '#cf9bb6';
    paint.font = '24px system-ui, sans-serif';
    paint.fillText(rippleLanguage.text('RIPPLE ARCHIVE', '波纹档案馆'), 90, 966);

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = 'ripple-passport-' + entry.id.replace(/[^a-zA-Z0-9_-]/g, '') + '.png';
    link.click();
    return true;
  }
  return { download };
})();
