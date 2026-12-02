'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Loader2, RefreshCw, ServerCrash } from 'lucide-react';
import { checkBackendHealth, SERVICE_UNAVAILABLE_MESSAGE } from '@/lib/api';
import { isBackendDown, subscribeBackendStatus } from '@/lib/backend-status';
import { useT } from '@/lib/i18n';

// How often to re-check while the service is down, so the banner clears by
// itself once the backend is back.
const RECHECK_INTERVAL_MS = 15_000;

// Shown across the top of every page while the backend can't be reached.
// Any API call can trigger it (see apiFetch); it also checks once when the
// site loads, so a visitor learns about an outage before filling in a form.
export function BackendStatusBanner() {
  const { t } = useT();
  const down = useSyncExternalStore(subscribeBackendStatus, isBackendDown, () => false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    void checkBackendHealth();
  }, []);

  useEffect(() => {
    if (!down) return;
    const id = window.setInterval(() => void checkBackendHealth(), RECHECK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [down]);

  if (!down) return null;

  const retry = async () => {
    setChecking(true);
    await checkBackendHealth();
    setChecking(false);
  };

  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-destructive px-4 py-2 text-center text-sm font-medium text-destructive-foreground shadow-md"
    >
      <ServerCrash className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{t(SERVICE_UNAVAILABLE_MESSAGE)}</span>
      <button
        type="button"
        onClick={retry}
        disabled={checking}
        className="inline-flex items-center gap-1 rounded-md border border-current px-2 py-0.5 text-xs underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current disabled:opacity-70"
      >
        {checking ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3 w-3" aria-hidden="true" />}
        {t('Try again')}
      </button>
    </div>
  );
}
