import { useEffect, useState } from 'react';
import { RACE_CONFIG } from './raceConfig';

export type Availability = 'checking' | 'available' | 'missing';

/**
 * Probes the model URL before the GLTF loader runs. Vite's dev server answers
 * unknown paths with index.html (200), so we also require a non-HTML
 * content type; that is what makes 'missing' reliable in dev mode.
 */
export function useModelAvailability(): Availability {
  const [state, setState] = useState<Availability>('checking');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(RACE_CONFIG.model.url);
        const type = res.headers.get('content-type') ?? '';
        const ok = res.ok && !type.includes('text/html');
        if (!cancelled) setState(ok ? 'available' : 'missing');
      } catch {
        if (!cancelled) setState('missing');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
