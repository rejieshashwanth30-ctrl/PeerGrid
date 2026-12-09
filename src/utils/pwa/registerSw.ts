export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => {
        // Non-fatal if browser blocks SW in private mode
      });
  });
}

export async function clearPrivateServiceWorkerCaches(): Promise<void> {
  if (typeof window === 'undefined') return;

  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_PRIVATE_CACHES' });
  }

  if ('caches' in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== 'peergrid-static-v1')
          .map((key) => caches.delete(key)),
      );
    } catch {
      // Ignore cache API errors
    }
  }
}
