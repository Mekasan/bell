import { act } from '@testing-library/react';

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

/** A promise whose settlement is controlled by the test. */
export function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** A promise that never settles: keeps a request "in flight" for the rest of the test. */
export function pending<T>(): Promise<T> {
  return new Promise<T>(() => undefined);
}

/**
 * Lets queued work run to completion: pending promise chains plus TanStack
 * Query's batched observer notifications (scheduled with `setTimeout(0)`).
 * Use it before asserting that something did NOT change.
 */
export async function flushAsyncWork(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
}
