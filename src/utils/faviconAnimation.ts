// Animate the tab icon as PNG frames: SVG favicon animation is not universal.
export function startFaviconAnimation() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link || !window.matchMedia) return () => {};
  const staticHref = link.href;
  const staticType = link.type;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const image = new Image();
  let timer: ReturnType<typeof setInterval> | undefined;
  let ready = false;
  let frame = 0;
  let disposed = false;
  const stop = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    link.href = staticHref;
    link.type = staticType;
  };
  const draw = () => {
    const phase = (frame++ % 24) / 24 * Math.PI * 2;
    ctx.clearRect(0, 0, 32, 32);
    ctx.save();
    ctx.translate(16, 16 + Math.sin(phase) * 0.6);
    ctx.scale(0.94, 0.94);
    ctx.filter = `brightness(${1.08 + Math.sin(phase) * 0.08})`;
    ctx.drawImage(image, -16, -16, 32, 32);
    ctx.restore();
    try {
      link.type = 'image/png';
      link.href = canvas.toDataURL('image/png');
    } catch { stop(); }
  };
  const sync = () => {
    stop();
    if (disposed || !ready || motion.matches || document.hidden) return;
    timer = setInterval(draw, 160);
    draw();
  };
  image.onload = () => { ready = true; sync(); };
  image.onerror = stop;
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  image.src = staticHref;
  return () => {
    disposed = true;
    stop();
    image.onload = image.onerror = null;
    motion.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
  };
}
