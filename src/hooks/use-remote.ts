import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/** Runs an async loader on mount / when deps change; toasts server errors. */
export function useRemote<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fn); fnRef.current = fn;
  const run = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await fnRef.current()); }
    catch (e) { const m = e instanceof Error ? e.message : "Server error"; setError(m); toast.error(m); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void run(); }, deps);
  return { data, loading, error, reload: run };
}

/** Wraps an action with error toasts. Returns undefined when it failed. */
export async function attempt<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try { return await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : "Server error"); return undefined; }
}
