/** Counts in-flight background work (event handlers, inline jobs) so tests and shutdown can wait for it. */
let active = 0;

export function track(promise) {
  active += 1;
  return Promise.resolve(promise).finally(() => {
    active -= 1;
  });
}

export const activeCount = () => active;
