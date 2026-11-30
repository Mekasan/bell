/** The first `AbortSignal` among the arguments a mocked function was called with. */
export function abortSignalIn(
  args: readonly unknown[] | undefined,
): AbortSignal | undefined {
  return args?.find((arg): arg is AbortSignal => arg instanceof AbortSignal);
}
