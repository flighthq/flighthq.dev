import { fillSizeFigures } from './size-figures';

const base = import.meta.env.BASE_URL;
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-tool]')) {
  const raw = link.getAttribute('href') ?? '';
  if (raw.startsWith('http')) continue;
  link.href = `${base}${link.dataset.tool}/`;
}

// A single Flight-rendered background: a drifting particle field fills the screen, so the page
// dogfoods the SDK instead of faking motion with CSS. It is progressive enhancement — the page is
// fully readable over the static dark background without it, so this is deliberately not wrapped in
// try/catch: if Gl is unavailable (old hardware, headless capture) the error surfaces in the
// console and the static background simply remains.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  const startBackground = (): void => {
    void import('./background-particles')
      .then(({ startParticleBackground }) => startParticleBackground())
      .catch(() => undefined);
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(startBackground, { timeout: 1500 });
  else globalThis.setTimeout(startBackground, 300);
}

// The hero "live code" panel renders small scenes with the Canvas renderer (no extra Gl context),
// dogfooding the same explicit API printed beside it. Tabs swap both the scene and the snippet. It
// returns early if its mount elements are absent, so it never blocks the rest of the page.
const demo = document.querySelector<HTMLElement>('[data-live-demo]');
if (demo !== null) {
  const loadDemo = (): void => {
    void import('./hero-demo')
      .then(({ startHeroDemo }) => startHeroDemo())
      .catch(() => demo.classList.add('demo-unavailable'));
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      loadDemo();
    }, { rootMargin: '300px' });
    observer.observe(demo);
  } else loadDemo();
}

// Fill the bundle-size figures from the committed size baseline (real gzip numbers, build-time).
fillSizeFigures();

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.addEventListener('click', async () => {
    const target = document.getElementById(button.dataset.copy ?? '');
    if (target === null) return;
    if (navigator.clipboard === undefined) return;
    await navigator.clipboard.writeText(target.textContent?.trim() ?? '');
    const previous = button.textContent;
    button.textContent = 'Copied';
    window.setTimeout(() => { button.textContent = previous; }, 1400);
  });
}
