export function createStore(initial) {
  let state = { ...initial };
  const listeners = new Set();

  return {
    getState() { return state; },
    setState(partial) {
      const prev = state;
      state = { ...state, ...partial };
      for (const fn of listeners) fn(state, prev);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
