'use client';

// Tracks whether the backend is reachable, so one banner (BackendStatusBanner)
// can tell the user "the service is down" no matter which page or request
// noticed it. apiFetch reports into this after every call; the banner reads it.

type Listener = () => void;

let backendDown = false;
const listeners = new Set<Listener>();

export function reportBackendStatus(down: boolean): void {
  if (backendDown === down) return;
  backendDown = down;
  listeners.forEach((l) => l());
}

export function isBackendDown(): boolean {
  return backendDown;
}

// Shape expected by React's useSyncExternalStore.
export function subscribeBackendStatus(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
