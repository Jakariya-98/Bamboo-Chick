import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * const { data, error, loading, reload, setData } = useFetch(() => api.products(), [deps])
 */
export default function useFetch(fn, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // Only the latest request may publish results, including after filter changes.
  const sequence = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps);

  const reload = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const next = await load();
      if (request === sequence.current) setData(next);
    }
    catch (e) { if (request === sequence.current) setError(e); }
    finally { if (request === sequence.current) setLoading(false); }
  }, [load]);

  useEffect(() => {
    reload();
    return () => { sequence.current++; };
  }, [reload]);

  return { data, error, loading, reload, setData };
}
