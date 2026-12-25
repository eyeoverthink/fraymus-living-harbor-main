// A page without a browser: just enough window, document and clock to run the real game code in Node.
// Time only moves when advance() is called, so a day in the harbor takes a second and every run is the same.
export function virtualPage({ width = 1280, height = 720, createCanvas = null, startMs = Date.UTC(2026, 11, 25, 20, 0, 0) } = {}) {
  let now = startMs, perf = 0, seq = 1;
  const timers = new Map();
  const add = (fn, ms, every) => { const id = seq++; timers.set(id, { fn, at: perf + Math.max(0, ms || 0), every: every ? Math.max(1, ms) : 0 }); return id; };
  const clear = (id) => { timers.delete(id); };
  const kept = new Map();
  const storage = {
    getItem: (k) => (kept.has(k) ? kept.get(k) : null),
    setItem: (k, v) => { kept.set(k, String(v)); },
    removeItem: (k) => { kept.delete(k); },
    clear: () => kept.clear(),
  };
  const target = () => {
    const l = new Map();
    return {
      addEventListener: (t, f) => { if (!l.has(t)) l.set(t, new Set()); l.get(t).add(f); },
      removeEventListener: (t, f) => l.get(t)?.delete(f),
      dispatchEvent: (e) => { for (const f of [...(l.get(e.type) ?? [])]) f(e); return true; },
    };
  };
  // A 2D context that draws nothing but remembers every word written on it.
  const paper = (canvas) => {
    const words = [];
    canvas.words = words;
    const base = {
      canvas, measureText: (t) => ({ width: String(t).length * 9 }),
      fillText: (t) => { words.push(String(t)); }, strokeText: () => {},
      createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), createPattern: () => null,
      getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    };
    return new Proxy(base, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  };
  const element = (tag) => {
    if (tag === 'canvas' && createCanvas) {
      const c = createCanvas(300, 150);
      const ctx = c.getContext('2d');
      const words = [];
      const fill = ctx.fillText.bind(ctx);
      ctx.fillText = (t, ...rest) => { words.push(String(t)); return fill(t, ...rest); };
      const t = target();
      Object.assign(c, t, { words, style: {}, getContext: () => ctx, setAttribute() {}, remove() {} });
      return c;
    }
    const el = {
      ...target(), tagName: tag.toUpperCase(), style: {}, dataset: {}, children: [], width: 300, height: 150,
      clientWidth: width, clientHeight: height, classList: { add() {}, remove() {} }, innerHTML: '', textContent: '',
      setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild(c) { this.children.push(c); return c; }, removeChild() {}, remove() {}, click() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, right: width, bottom: height, width, height, x: 0, y: 0 }),
      setPointerCapture() {}, releasePointerCapture() {}, focus() {}, blur() {},
    };
    let ctx = null;
    el.getContext = (kind) => (kind === '2d' ? (ctx ??= paper(el)) : null);
    el.getRootNode = () => el;
    el.ownerDocument = document;
    return el;
  };
  const document = { ...target(), hidden: false, visibilityState: 'visible', createElement: element, createElementNS: (_n, t) => element(t), body: null, documentElement: null, querySelector: () => null, getElementById: () => null };
  document.body = element('body'); document.documentElement = element('html');
  const location = { href: 'http://localhost:3000/', search: '', hash: '', pathname: '/', origin: 'http://localhost:3000' };
  const window = {
    ...target(), document, location, localStorage: storage, sessionStorage: storage, innerWidth: width, innerHeight: height, devicePixelRatio: 1,
    setTimeout: (f, ms) => add(f, ms, false), clearTimeout: clear, setInterval: (f, ms) => add(f, ms, true), clearInterval: clear,
    requestAnimationFrame: (f) => add(() => f(perf), 16, false), cancelAnimationFrame: clear,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), history: { replaceState() {}, pushState() {} },
    getComputedStyle: () => ({}), scrollTo() {},
  };
  window.window = window; window.self = window;
  const RealDate = Date;
  class PageDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const set = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  const real = { setTimeout: globalThis.setTimeout };
  for (const k of ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame']) set(k, k === 'window' ? window : window[k]);
  set('self', window); set('Date', PageDate); set('performance', { now: () => perf, mark() {}, measure() {} });
  set('navigator', { userAgent: 'node', language: 'en-US', maxTouchPoints: 0 });
  set('HTMLCanvasElement', class {}); set('HTMLImageElement', class {}); set('Image', class { set src(_v) {} addEventListener() {} });
  // Let promises settle: real macrotasks, so nothing in the page's own clock moves.
  const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };
  return {
    window, document, storage, kept, settle,
    now: () => now,
    jump: (ms) => { now += ms; }, // the wall clock moves while the page is closed
    async advance(ms, onStep) {
      const end = perf + ms;
      let guard = 0;
      for (;;) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next.t.at)) next = { id, t };
        if (!next) break;
        now += next.t.at - perf; perf = next.t.at;
        if (next.t.every) next.t.at = perf + next.t.every; else timers.delete(next.id);
        next.t.fn(perf);
        if (++guard % 40 === 0) await settle();
        onStep?.();
      }
      now += end - perf; perf = end;
      await settle();
    },
    hide(hidden) {
      document.hidden = hidden; document.visibilityState = hidden ? 'hidden' : 'visible';
      document.dispatchEvent({ type: 'visibilitychange' });
      if (hidden) window.dispatchEvent({ type: 'pagehide' });
    },
    real,
  };
}
