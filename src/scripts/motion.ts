import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Resolves when the loader has lifted and the page is visible. */
export function markRevealed() {
  const w = window as any;
  if (w.__tkRevealed) return;
  w.__tkRevealed = true;
  window.dispatchEvent(new Event('tk:revealed'));
}
export function onRevealed(cb: () => void) {
  if ((window as any).__tkRevealed) cb();
  else window.addEventListener('tk:revealed', () => cb(), { once: true });
}

let started = false;
export function startSmoothScroll() {
  if (started || reduceMotion()) return;
  started = true;
  const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  (window as any).__lenis = lenis;
  if (document.documentElement.classList.contains('pl-lock')) lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

/** Wrap each word of an element's text nodes in spans (keeps inline elements like <span class="blue">). */
export function splitWords(el: HTMLElement): HTMLElement[] {
  if (el.dataset.split) return [...el.querySelectorAll<HTMLElement>('.w')];
  el.dataset.split = '1';
  const out: HTMLElement[] = [];
  const walk = (node: Node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const parts = (n.textContent || '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          const s = document.createElement('span');
          s.className = 'w';
          s.style.display = 'inline-block';
          s.textContent = p;
          out.push(s);
          frag.appendChild(s);
        });
        n.parentNode!.replaceChild(frag, n);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(el);
  return out;
}

/** Words rise 45px and fade in, one after another (immediate = right after the loader lifts). */
export function splitReveal(selector: string, opts: { immediate?: boolean; delay?: number; y?: number } = {}) {
  if (reduceMotion()) return;
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    const words = splitWords(el);
    const to = { y: 0, opacity: 1, duration: 0.9, ease: 'power2.out', stagger: 0.07, delay: opts.delay ?? 0, clearProps: 'transform,opacity' };
    gsap.set(words, { y: opts.y ?? 45, opacity: 0 });
    if (opts.immediate) onRevealed(() => gsap.to(words, to));
    else gsap.to(words, { ...to, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  });
}

/** Paragraph words light up from faint to full as the reader scrolls through them. */
export function scrollLight(selector: string) {
  if (reduceMotion()) return;
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    const words = splitWords(el);
    gsap.fromTo(words, { opacity: 0.22 }, {
      opacity: 1, ease: 'none', stagger: 0.1,
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
    });
  });
}

/** Sections below the first that are already on screen when the loader lifts fade in after the headline. */
export function holdBelowHeadline() {
  if (reduceMotion()) return;
  const rest = [...document.querySelectorAll<HTMLElement>('main > section:not(:first-child)')].filter(
    (el) => el.getBoundingClientRect().top < window.innerHeight,
  );
  if (!rest.length) return;
  gsap.set(rest, { opacity: 0, y: 30 });
  onRevealed(() => gsap.to(rest, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out', delay: 0.3, clearProps: 'transform,opacity' }));
}

/** Soft rise for blocks. */
export function reveal(selector: string) {
  if (reduceMotion()) return;
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    gsap.from(el, { y: 36, opacity: 0, duration: 1.2, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
}

export { gsap, ScrollTrigger };
