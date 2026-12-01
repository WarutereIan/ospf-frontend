import { useCallback, useEffect, useState } from "react";

interface LoadState<T> {
  sig: string;
  data: T | undefined;
  error: unknown;
}

/**
 * Fetch on mount and whenever `deps` change; `reload()` fetches again.
 * State is only set from the request's callbacks (no synchronous setState in
 * the effect). The last good data stays visible while a reload runs.
 *
 *   const { data, error, loading, reload } = useLoad(() => getOrders(), []);
 */
export function useLoad<T>(fn: () => Promise<T>, deps: readonly unknown[]) {
  const [key, setKey] = useState(0);
  const sig = JSON.stringify([key, ...deps]);
  const [state, setState] = useState<LoadState<T>>({ sig: "", data: undefined, error: undefined });

  useEffect(() => {
    let alive = true;
    fn().then(
      (data) => alive && setState({ sig, data, error: undefined }),
      (error) => alive && setState((s) => ({ sig, data: s.data, error: error ?? new Error("Request failed") })),
    );
    return () => {
      alive = false;
    };
    // `sig` captures key + deps; `fn` is recreated every render by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const reload = useCallback(() => setKey((k) => k + 1), []);
  const settled = state.sig === sig;
  return {
    data: state.data,
    /** The error of the latest request (undefined while it runs or when it worked). */
    error: settled ? state.error : undefined,
    loading: !settled,
    reload,
    /** Replace the data locally (e.g. after a mutation returned the new value). */
    setData: (data: T) => setState((s) => ({ ...s, data })),
  };
}
