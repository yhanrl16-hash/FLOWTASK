import {BRAND_IMAGE_CHANGED, BRAND_IMAGE_KEY, readBrandImage} from './brandImage';

/**
 * Alterna o símbolo FLOWTASK com o cubo na aba a cada 6s.
 * Não depende do estado de autenticação e respeita movimento reduzido.
 */
export const FAVICON_ALTERNATION_MS = 6_000;

export function startFaviconAnimation() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link || !window.matchMedia) return () => {};
  const originalHref = link.href;
  const originalType = link.type;
  const cubeHref = new URL('/favicon-cube.svg', originalHref).href;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer: ReturnType<typeof setInterval> | undefined;
  let disposed = false;
  let showingCube = false;

  const logo = () => {
    const custom = readBrandImage();
    link.href = custom ?? originalHref;
    link.type = custom ? 'image/png' : originalType;
    showingCube = false;
  };
  const toggle = () => {
    if (showingCube) logo();
    else {
      link.href = cubeHref;
      link.type = 'image/svg+xml';
      showingCube = true;
    }
  };
  const stopTimer = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  };
  const sync = () => {
    stopTimer();
    logo();
    if (disposed || motion.matches || document.hidden) return;
    timer = setInterval(toggle, FAVICON_ALTERNATION_MS);
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === BRAND_IMAGE_KEY) sync();
  };

  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener(BRAND_IMAGE_CHANGED, sync);
  window.addEventListener('storage', onStorage);
  sync();

  return () => {
    disposed = true;
    stopTimer();
    link.href = originalHref;
    link.type = originalType;
    motion.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener(BRAND_IMAGE_CHANGED, sync);
    window.removeEventListener('storage', onStorage);
  };
}
