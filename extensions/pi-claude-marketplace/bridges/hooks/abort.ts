/** Runs the exchange until it settles, Pi cancels it, or its deadline expires. */
export async function withHookDeadline<T extends object>(
  seconds: number,
  caller: AbortSignal | undefined,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T | "cancelled" | "timeout"> {
  if (caller?.aborted) {
    return "cancelled";
  }

  const controller = new AbortController();
  const milliseconds = Math.min(2 ** 31 - 1, Math.ceil(seconds * 1000));
  let timer: NodeJS.Timeout | undefined;
  // The Promise constructor installs the listener synchronously.
  let cancel!: () => void;
  // Settle first, since a resolver or stream can ignore the signal or reject on abort.
  const interrupted = new Promise<"cancelled" | "timeout">((resolve) => {
    cancel = () => {
      resolve("cancelled");
      controller.abort();
    };

    caller?.addEventListener("abort", cancel, { once: true });
    timer = setTimeout(() => {
      resolve("timeout");
      controller.abort();
    }, milliseconds);
    timer.unref();
  });

  try {
    return await Promise.race([interrupted, run(controller.signal)]);
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", cancel);
  }
}
