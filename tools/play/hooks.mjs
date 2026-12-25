// Runs one React hook with no page: state, refs, memo and effects behave as in React, renders are immediate.
let cur = null;
const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
const slot = (make) => { const i = cur.i++; return (cur.slots[i] ??= make()); };
export const useRef = (v) => slot(() => ({ current: v }));
export function useState(init) {
  const inst = cur;
  const s = slot(() => { const st = { v: typeof init === 'function' ? init() : init }; st.set = (n) => { const v = typeof n === 'function' ? n(st.v) : n; if (!Object.is(v, st.v)) { st.v = v; inst.dirty(); } }; return st; });
  return [s.v, s.set];
}
export function useMemo(make, deps) { const s = slot(() => ({})); if (!same(s.deps, deps)) { s.v = make(); s.deps = deps; } return s.v; }
export const useCallback = (f, deps) => useMemo(() => f, deps);
export function useEffect(run, deps) { const s = slot(() => ({})); if (!s.ran || !deps || !same(s.deps, deps)) cur.after.push(() => { s.off?.(); s.off = run() || undefined; }); s.ran = true; s.deps = deps; }
export const useLayoutEffect = useEffect;
export function mount(render) {
  const inst = { slots: [], i: 0, after: [], value: null, busy: false, again: false, dirty() { if (inst.busy) inst.again = true; else inst.draw(); } };
  inst.draw = () => {
    let n = 0;
    do {
      inst.busy = true; inst.again = false; inst.i = 0; inst.after = [];
      const before = cur; cur = inst; inst.value = render(); cur = before;
      for (const f of inst.after) f();
      inst.busy = false;
      if (++n > 50) throw new Error('This hook keeps drawing itself.');
    } while (inst.again);
    return inst.value;
  };
  inst.draw();
  return { get value() { return inst.value; }, draw: inst.draw, close() { for (const s of inst.slots) s?.off?.(); } };
}
export default {};
