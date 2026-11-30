/**
 * Runs one task at a time. Values that arrive while one is running replace each other, so only the
 * newest runs next.
 */
export function latestOnly<T>(task: (value: T) => Promise<void>) {
  let running = false;
  let next: { value: T } | undefined;

  return async function run(value: T) {
    next = { value };
    if (running) return;

    running = true;
    try {
      while (next) {
        const current: T = next.value;
        next = undefined;
        await task(current);
      }
    } finally {
      running = false;
    }
  };
}
