import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../lib/api";

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface UseAsyncResult<T> extends AsyncState<T> {
  refetch: () => void;
  setData: (updater: T | ((prev: T | null) => T)) => void;
}

/**
 * Runs an async fetcher on mount (and when `deps` change), exposing
 * loading/error/data plus a `refetch`. Centralises the loading/error/retry
 * contract every data page in the brief needs.
 */
export function useAsync<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: unknown[] = [],
): UseAsyncResult<T> {
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    loading: true,
    error: null,
  });
  const [nonce, setNonce] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    fetcher(controller.signal)
      .then((data) => {
        if (mounted.current && !controller.signal.aborted) {
          setState({ data, loading: false, error: null });
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as Error).name === "AbortError") return;
        if (!mounted.current) return;
        const message =
          err instanceof ApiError ? err.message : "Unexpected error. Please try again.";
        setState((s) => ({ ...s, loading: false, error: message }));
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const refetch = useCallback(() => setNonce((n) => n + 1), []);

  const setData = useCallback((updater: T | ((prev: T | null) => T)) => {
    setState((s) => ({
      ...s,
      data:
        typeof updater === "function"
          ? (updater as (prev: T | null) => T)(s.data)
          : updater,
    }));
  }, []);

  return { ...state, refetch, setData };
}
