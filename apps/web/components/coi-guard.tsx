'use client';

import { useEffect } from 'react';

const RELOAD_FLAG = 'openforge.coi-reloaded';

/**
 * crossOriginIsolated is fixed when the document is served. Client-side
 * navigation into /studio (router.push from login/register, <Link> from home)
 * keeps the previous document, so COOP/COEP headers never apply and
 * WebContainer can't boot. Force one real document load to pick them up.
 */
export default function CrossOriginIsolationGuard() {
  useEffect(() => {
    if (window.crossOriginIsolated) {
      sessionStorage.removeItem(RELOAD_FLAG);
      return;
    }
    // Insecure origins (e.g. http://<lan-ip>:3000) can never be isolated.
    if (!window.isSecureContext || sessionStorage.getItem(RELOAD_FLAG)) return;
    sessionStorage.setItem(RELOAD_FLAG, '1');
    window.location.replace(window.location.href);
  }, []);

  return null;
}
