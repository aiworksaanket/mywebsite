/**
 * ThreeUI <ConstellationField /> (variant "constellation-field", source revision SHA-256
 * 1920ad4fe34f), ported to plain TypeScript for this Astro site, which has no React.
 *
 * The React wrapper (src/shaders/neuform-isolated/NeuformBatchEffects.tsx in the registered
 * bundle) only builds an <iframe srcdoc> from the authored HTML. The parts this variant uses are
 * copied here unchanged: the defaults and clamps, the constellation definition and its patch(),
 * buildFocusedDocument(), and the iframe's attributes, styles and control message. The authored
 * page itself is ./sources/constellation-field.html, byte for byte.
 * What changed: React's useMemo/useEffect/JSX become one mount() call, and only this variant's
 * definition is kept (the wrapper imports sources for other effects that are not in the bundle).
 */
import constellationFieldSource from './sources/constellation-field.html?raw';
import { PALETTE } from '../../styles/palette';
import { introScript, type IntroFocus, type IntroShape } from './intro';

/* ---- copied from NeuformBatchEffects.tsx ---- */

type FocusRole = "background" | "ui";
type NeuformMode = "dark" | "light";
type NeuformModePreference = NeuformMode | "auto";

type FocusTarget = {
  selector: string;
  role: FocusRole;
  width?: string;
};

type BakeKnobs = {
  variant: string;
  size: number;
  gap: number;
  length: number;
  density: number;
  strokeWidth: number;
  mode: NeuformMode;
};

type EffectDefinition = {
  title: string;
  source: string;
  background: string | ((mode: NeuformMode) => string);
  defaultMode?: NeuformModePreference;
  supportsMode?: boolean;
  targets: readonly FocusTarget[];
  focusCss?: string;
  patch?: (source: string, knobs: BakeKnobs) => string;
};

export type NeuformBatchEffectProps = {
  variant?: string;
  mode?: NeuformModePreference;
  speed?: number;
  size?: number;
  gap?: number;
  length?: number;
  density?: number;
  strokeWidth?: number;
  opacity?: number;
  hue?: number;
  saturation?: number;
  brightness?: number;
};

export const NEUFORM_BATCH_DEFAULTS = {
  mode: "dark" as NeuformMode,
  speed: 1,
  size: 1,
  gap: 2,
  length: 1,
  density: 1,
  strokeWidth: 1,
  opacity: 1,
  hue: 0,
  saturation: 1,
  brightness: 1,
} as const;

const LIGHT_PAPER = "#eef1f6";

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function scaleCount(base: number, density: number, minimum = 1) {
  return Math.max(minimum, Math.round(base * density));
}

function resolveMode(mode: NeuformMode | number | string | undefined, fallback: NeuformMode = "dark"): NeuformMode {
  if (mode === undefined || mode === null) return fallback;
  if (mode === "light" || mode === 1 || mode === "1") return "light";
  return "dark";
}

function readAutomaticMode(): NeuformMode {
  if (typeof document === "undefined" || typeof window === "undefined") return "dark";
  const root = document.documentElement;
  const declared = root.dataset.scheme ?? root.dataset.theme;
  if (declared === "light" || declared === "dark") return declared;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveBackground(background: EffectDefinition["background"], mode: NeuformMode) {
  return typeof background === "function" ? background(mode) : background;
}

const constellationField: EffectDefinition = {
    title: "Constellation Field",
    source: constellationFieldSource,
    supportsMode: true,
    background: (mode) => (mode === "light" ? LIGHT_PAPER : "#070914"),
    targets: [{ selector: "#constellationCanvas", role: "background" }],
    patch(source, { size, length, density, strokeWidth, mode }) {
      let next = source
        .replace("const LINK = 160;", `const LINK = ${Math.round(160 * length)};`)
        .replace(
          "const MAX_NODES = window.innerWidth < 768 ? 40 : 85;",
          `const MAX_NODES = window.innerWidth < 768 ? ${scaleCount(40, density, 8)} : ${scaleCount(85, density, 12)};`,
        )
        .replace(
          "radius: Math.random() * 2.4 + 1.8",
          `radius: (Math.random() * 2.4 + 1.8) * ${size}`,
        )
        .replace("ctx.lineWidth = 1;", `ctx.lineWidth = ${Number(Math.max(0.25, strokeWidth).toFixed(2))};`)
        .replace("node.x += node.vx;", "node.x += node.vx * ((window.__SF_CONTROLS&&window.__SF_CONTROLS.speed)||1);")
        .replace("node.y += node.vy;", "node.y += node.vy * ((window.__SF_CONTROLS&&window.__SF_CONTROLS.speed)||1);");
      if (mode === "light") {
        // Deeper bronze ink so gold nodes stay readable on paper.
        next = next
          .replace("ctx.strokeStyle = '#E6C879';", "ctx.strokeStyle = '#8B6914';")
          .replace("ctx.fillStyle = '#E6C879';", "ctx.fillStyle = '#8B6914';");
      }
      return next;
    },
};

function buildFocusedDocument(
  definition: EffectDefinition,
  knobs: BakeKnobs & {
    speed: number;
    opacity: number;
  },
) {
  const mode = knobs.mode;
  const background = resolveBackground(definition.background, mode);
  const targetJson = JSON.stringify(definition.targets).replace(/</g, "\\u003c");
  const controlsJson = JSON.stringify({
    mode,
    speed: knobs.speed,
    size: knobs.size,
    gap: knobs.gap,
    length: knobs.length,
    density: knobs.density,
    strokeWidth: knobs.strokeWidth,
    opacity: knobs.opacity,
  }).replace(/</g, "\\u003c");
  const patchedSource = definition.patch
    ? definition.patch(definition.source, {
        variant: knobs.variant,
        size: knobs.size,
        gap: knobs.gap,
        length: knobs.length,
        density: knobs.density,
        strokeWidth: knobs.strokeWidth,
        mode,
      })
    : definition.source;
  const focusStyle = `<style data-threeui-focus>
html, body { width: 100% !important; height: 100% !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: ${background} !important; }
body { position: relative !important; display: flex !important; align-items: center !important; justify-content: center !important; }
body > * { visibility: hidden !important; }
body[data-threeui-ready] > [data-threeui-role] { visibility: visible !important; }
[data-threeui-residual] { display: none !important; }
[data-threeui-role="background"] { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important; z-index: 0 !important; opacity: 1 !important; pointer-events: none !important; }
[data-threeui-role="ui"] { position: relative !important; z-index: 1 !important; width: min(calc(100% - 32px), var(--threeui-target-width, 1040px)) !important; max-width: none !important; max-height: calc(100% - 32px) !important; margin: auto !important; overflow: auto !important; opacity: 1 !important; transform: none !important; filter: none !important; flex: none !important; box-sizing: border-box !important; }
${definition.focusCss ?? ""}
</style>`;
  const controlScript = `<script data-threeui-controls>
(function () {
  var controls = ${controlsJson};
  window.__SF_CONTROLS = controls;
  var origin = performance.now();
  var virtual = 0;
  var last = origin;
  var performanceNow = performance.now.bind(performance);
  var dateNow = Date.now.bind(Date);
  var dateOrigin = dateNow();
  performance.now = function () {
    var real = performanceNow();
    virtual += (real - last) * (controls.speed || 1);
    last = real;
    return origin + virtual;
  };
  Date.now = function () {
    return dateOrigin + (performance.now() - origin);
  };
  var raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (callback) {
    return raf(function () {
      callback(performance.now());
    });
  };
  function applyVisual() {
    var opacity = controls.opacity == null ? 1 : controls.opacity;
    var size = controls.size == null ? 1 : controls.size;
    Array.prototype.forEach.call(document.querySelectorAll('[data-threeui-role]'), function (element) {
      element.style.opacity = String(opacity);
      if (element.getAttribute('data-threeui-role') === 'ui') {
        element.style.transform = 'scale(' + size + ')';
        element.style.transformOrigin = 'center center';
      }
    });
  }
  window.addEventListener('message', function (event) {
    if (!event.data || event.data.type !== 'threeui-controls') return;
    var next = event.data.controls || {};
    Object.keys(next).forEach(function (key) { controls[key] = next[key]; });
    applyVisual();
  });
  window.__SF_APPLY_CONTROLS = applyVisual;
})();
</script>`;
  const focusScript = `<script data-threeui-focus>
(function () {
  var isolated = false;
  function isolate() {
    if (isolated) return;
    var specs = ${targetJson};
    var roots = [];
    specs.forEach(function (spec) {
      var element = document.querySelector(spec.selector);
      if (!element) return;
      element.setAttribute('data-threeui-role', spec.role);
      if (spec.width) element.style.setProperty('--threeui-target-width', spec.width);
      if (!roots.some(function (root) { return root.contains(element); })) roots.push(element);
    });
    if (!roots.length) return;
    isolated = true;
    roots.forEach(function (root) { document.body.appendChild(root); });
    Array.from(document.body.children).forEach(function (element) {
      if (roots.indexOf(element) !== -1) return;
      element.setAttribute('data-threeui-residual', '');
      element.setAttribute('aria-hidden', 'true');
      if ('inert' in element) element.inert = true;
    });
    document.body.setAttribute('data-threeui-ready', '');
    if (window.__SF_APPLY_CONTROLS) window.__SF_APPLY_CONTROLS();
    requestAnimationFrame(function () { window.dispatchEvent(new Event('resize')); });
  }
  function scheduleIsolation() { setTimeout(isolate, 100); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scheduleIsolation, { once: true });
  else scheduleIsolation();
  window.addEventListener('load', isolate, { once: true });
})();
</script>`;
  return patchedSource
    .replace(/<head([^>]*)>/i, `<head$1>${controlScript}${focusStyle}`)
    .replace(/<\/body>/i, `${focusScript}</body>`);
}

/* ---- this site ---- */

/**
 * The site's additions on top of the authored patch. The field's pale gold becomes the site's
 * signal orange (PALETTE.signal), the same way the patch itself recolours it for light mode.
 * With an intro, the nodes first form one shape on arrival (./intro.ts) and then drift as
 * authored: the intro needs the link distance to be adjustable and a hook in the render loop.
 */
function siteDefinition(intro?: IntroShape, focus?: IntroFocus, relay = false): EffectDefinition {
  return {
    ...constellationField,
    patch(source, knobs) {
      let next = (constellationField.patch ? constellationField.patch(source, knobs) : source)
        .replace("ctx.strokeStyle = '#E6C879';", `ctx.strokeStyle = '${PALETTE.signal}';`)
        .replace("ctx.fillStyle = '#E6C879';", `ctx.fillStyle = '${PALETTE.signal}';`)
        // the pull toward the pointer, 30% quicker than authored (0.005 a frame)
        .replace('node.x -= (node.x - pointer.x) * 0.005;', 'node.x -= (node.x - pointer.x) * 0.0065;')
        .replace('node.y -= (node.y - pointer.y) * 0.005;', 'node.y -= (node.y - pointer.y) * 0.0065;')
        // On a phone the authored numbers are a desktop screen's: 40 nodes linking 160px apart and a
        // 220px pull turn a narrow column into a knot and a short panel into a solid mesh. There the
        // node count follows the frame's area, the link reach the spacing between nodes, and the
        // pull the frame's size, so a phone shows the same open network as a desktop.
        .replace(/const MAX_NODES = window\.innerWidth < 768 \? (\d+) : (\d+);/,
          (_, small, large) => `const MAX_NODES = window.__fit.small ? Math.min(${small}, window.__fit.nodes) : ${large};`)
        .replace(/const LINK = (\d+);/, (_, link) => `const LINK = window.__fit.small ? Math.min(${link}, window.__fit.link) : ${link};`)
        .replace('if(pd < 220) {', 'if(pd < window.__fit.reach) {')
        .replace(/<\/head>/i, `${FIT_SCRIPT}</head>`);
      if (intro) {
        next = next
          .replace('const LINK = ', 'let LINK = ')
          .replace('nodes.forEach(node => {', 'if (window.__FORM) window.__FORM(nodes, width, height);\n            nodes.forEach(node => {')
          .replace(/<\/head>/i, `${introScript(intro, focus)}</head>`);
      }
      if (relay) {
        // the pointer, passed in by the page, for the field's own pointer pull
        next = next.replace(/<\/head>/i, `<script>addEventListener('message', function (e) { var d = e.data; if (d && d.type === 'site-pointer' && typeof pointer !== 'undefined') { pointer.x = d.x; pointer.y = d.y; } });</script></head>`);
      }
      return next;
    },
  };
}

/** Sizes the field to its frame on phones (read by the patches in siteDefinition). */
const FIT_SCRIPT = `<script>(function () {
  var w = innerWidth, h = innerHeight, small = w < 768;
  var n = Math.max(18, Math.min(40, Math.round(40 * w * h / (390 * 844))));
  window.__fit = { small: small, nodes: n, link: Math.round(1.3 * Math.sqrt(w * h / n)), reach: small ? Math.round(Math.min(220, 0.45 * Math.min(w, h))) : 220 };
})();</script>`;

/* ---- the component: NeuformBatchEffect without React ---- */

export type ConstellationFieldProps = Omit<NeuformBatchEffectProps, 'variant'> & {
  variant?: 'constellation-field';
  /** A shape the nodes form on arrival before they drift (this site's addition). */
  intro?: IntroShape;
  /** Where on the frame the intro shape forms (defaults to the middle). */
  introFocus?: IntroFocus;
  /**
   * For a field inside a link: the frame takes no pointer events (so the link and the site
   * cursor keep working) and the pointer over this element is passed in to the field's own
   * pointer pull instead.
   */
  pointerArea?: HTMLElement;
};

/** Mounts the field into `host` (sized by its CSS, like the docs' .shader-frame). Returns a cleanup. */
export function mountConstellationField(host: HTMLElement, props: ConstellationFieldProps = {}) {
  const definition = siteDefinition(props.intro, props.introFocus, !!props.pointerArea);
  const {
    variant = 'cube',
    mode,
    speed = NEUFORM_BATCH_DEFAULTS.speed,
    size = NEUFORM_BATCH_DEFAULTS.size,
    gap = NEUFORM_BATCH_DEFAULTS.gap,
    length = NEUFORM_BATCH_DEFAULTS.length,
    density = NEUFORM_BATCH_DEFAULTS.density,
    strokeWidth = NEUFORM_BATCH_DEFAULTS.strokeWidth,
    opacity = NEUFORM_BATCH_DEFAULTS.opacity,
    hue = NEUFORM_BATCH_DEFAULTS.hue,
    saturation = NEUFORM_BATCH_DEFAULTS.saturation,
    brightness = NEUFORM_BATCH_DEFAULTS.brightness,
  } = props as NeuformBatchEffectProps;
  const requestedMode = mode ?? definition.defaultMode ?? NEUFORM_BATCH_DEFAULTS.mode;
  const resolvedMode = requestedMode === 'auto'
    ? readAutomaticMode()
    : resolveMode(requestedMode, NEUFORM_BATCH_DEFAULTS.mode);
  const background = resolveBackground(definition.background, resolvedMode);
  const safeSpeed = clamp(speed, 0, 3);
  // Size accepts both multipliers (most effects) and absolute pixels (override grid).
  const safeSize = clamp(size, 0.05, 200);
  const safeGap = clamp(gap, 0, 64);
  const safeLength = clamp(length, 0.35, 2.5);
  const safeDensity = clamp(density, 0.25, 2.5);
  const safeStrokeWidth = clamp(strokeWidth, 0.25, 8);
  const safeOpacity = clamp(opacity, 0.05, 1);
  const safeHue = clamp(hue, -180, 180);
  const safeSaturation = clamp(saturation, 0, 2);
  const safeBrightness = clamp(brightness, 0.35, 1.65);

  // Baked geometry/mode knobs; speed/opacity stay live via postMessage + time wrap.
  const source = buildFocusedDocument(definition, {
    variant,
    mode: resolvedMode,
    speed: NEUFORM_BATCH_DEFAULTS.speed,
    size: safeSize,
    gap: safeGap,
    length: safeLength,
    density: safeDensity,
    strokeWidth: safeStrokeWidth,
    opacity: NEUFORM_BATCH_DEFAULTS.opacity,
  });

  const filter =
    safeHue === 0 && safeSaturation === 1 && safeBrightness === 1
      ? undefined
      : `hue-rotate(${safeHue}deg) saturate(${safeSaturation}) brightness(${safeBrightness})`;

  const iframe = document.createElement('iframe');
  iframe.title = definition.title;
  iframe.srcdoc = source;
  iframe.setAttribute('sandbox', 'allow-scripts');
  iframe.setAttribute('loading', 'eager');
  Object.assign(iframe.style, {
    display: 'block',
    width: '100%',
    height: '100%',
    border: '0',
    background,
  });
  if (filter) iframe.style.filter = filter;
  host.appendChild(iframe);

  const frame = iframe.contentWindow;
  frame?.postMessage(
    {
      type: 'threeui-controls',
      controls: {
        mode: resolvedMode,
        speed: safeSpeed,
        size: safeSize,
        gap: safeGap,
        length: safeLength,
        density: safeDensity,
        strokeWidth: safeStrokeWidth,
        opacity: safeOpacity,
      },
    },
    '*',
  );

  const unrelay = props.pointerArea ? relayPointer(iframe, props.pointerArea) : undefined;
  return () => { unrelay?.(); iframe.remove(); };
}

/**
 * Passes the pointer over `area` into the frame, in the frame's own coordinates, while it is over
 * the frame. Touch counts too: the nodes gather toward a finger as it touches or scrolls the page,
 * and ease back a moment after it lifts (the field itself only listens for a mouse).
 */
function relayPointer(iframe: HTMLIFrameElement, area: HTMLElement) {
  iframe.style.pointerEvents = 'none';
  let lift = 0;
  const send = (x: number, y: number) => iframe.contentWindow?.postMessage({ type: 'site-pointer', x, y }, '*');
  const away = () => send(-1000, -1000);
  const at = (cx: number, cy: number) => {
    clearTimeout(lift);
    const r = iframe.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) { away(); return; }
    send((cx - r.left) * (iframe.offsetWidth / (r.width || 1)), (cy - r.top) * (iframe.offsetHeight / (r.height || 1)));
  };
  const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') at(e.clientX, e.clientY); };
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') away(); };
  const onTouch = (e: TouchEvent) => { const t = e.touches[0]; if (t) at(t.clientX, t.clientY); };
  const onLift = () => { clearTimeout(lift); lift = window.setTimeout(away, 900); };
  area.addEventListener('pointermove', onMove, { passive: true });
  area.addEventListener('pointerleave', onLeave);
  area.addEventListener('touchstart', onTouch, { passive: true });
  area.addEventListener('touchmove', onTouch, { passive: true });
  area.addEventListener('touchend', onLift);
  area.addEventListener('touchcancel', onLift);
  return () => {
    clearTimeout(lift);
    area.removeEventListener('pointermove', onMove);
    area.removeEventListener('pointerleave', onLeave);
    area.removeEventListener('touchstart', onTouch);
    area.removeEventListener('touchmove', onTouch);
    area.removeEventListener('touchend', onLift);
    area.removeEventListener('touchcancel', onLift);
  };
}
