import { fillSizeFigures } from './size-figures';

// A single Flight-rendered background: a drifting particle field fills the screen, so the page
// dogfoods the SDK instead of faking motion with CSS. It is progressive enhancement — the page is
// fully readable over the static dark background without it, so a failure here is survivable and
// must not take the rest of the page down with it.
//
// It is survivable, not silent. The background renders onto a canvas whose clear colour matches the
// CSS body colour, so "the SDK threw" and "the SDK drew a calm empty field" look identical on screen —
// a missing Gl texture resolver hid behind exactly that for a whole release. Anything caught here is
// reported to the console so the next such failure announces itself.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  const startBackground = (): void => {
    void import('./background-particles')
      .then(({ startParticleBackground }) => startParticleBackground())
      .catch((error: unknown) => console.error('[flight] particle background failed to start', error));
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(startBackground, { timeout: 1500 });
  else globalThis.setTimeout(startBackground, 300);
}

// The hero "live code" panel renders small scenes with the Canvas renderer (no extra Gl context),
// dogfooding the same explicit API printed beside it. Tabs swap both the scene and the snippet. It
// returns early if its mount elements are absent, so it never blocks the rest of the page. Loaded on
// approach rather than at startup, which is what keeps the entry chunk small.
const demo = document.querySelector<HTMLElement>('[data-live-demo]');
if (demo !== null) {
  const loadDemo = (): void => {
    void import('./hero-demo')
      .then(({ startHeroDemo }) => startHeroDemo())
      .catch((error: unknown) => {
        // `.demo-unavailable` dims the panel and captions it, so a demo that never arrives reads as
        // deliberate rather than broken. Logged too — the class is for the visitor, not the developer.
        console.error('[flight] live demo failed to load', error);
        demo.classList.add('demo-unavailable');
      });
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

// Copy-to-clipboard for the install command. writeText rejects rather than returning undefined when
// the page is not a secure context or the user denies the permission, so the await needs a catch —
// without one the button keeps its "Copy" label over an unhandled rejection and looks merely inert.
//
// `label` is captured once per button instead of per click: reading it at click time meant a second
// click within the reset window captured "Copied" as the text to restore, and the button then said
// "Copied" forever.
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  const label = button.textContent ?? 'Copy';
  let resetAt: number | undefined;
  button.addEventListener('click', async () => {
    const target = document.getElementById(button.dataset.copy ?? '');
    if (target === null) return;
    try {
      await navigator.clipboard.writeText(target.textContent?.trim() ?? '');
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Press ⌘C';
    }
    window.clearTimeout(resetAt);
    resetAt = window.setTimeout(() => { button.textContent = label; }, 1400);
  });
}
