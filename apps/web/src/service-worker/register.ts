/**
 * Register the service worker for offline support.
 * Call this from the root layout or a client component on mount.
 */
export async function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });
    console.log('[SW] Registered:', registration.scope);

    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      newWorker?.addEventListener('statechange', () => {
        if (newWorker.state === 'activated') {
          console.log('[SW] New version activated');
        }
      });
    });
  } catch (error) {
    console.error('[SW] Registration failed:', error);
  }
}
