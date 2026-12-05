/** How the Midtrans popup ended. "pending" = a method was chosen (VA number, QRIS) but not paid yet. */
export type SnapResult = 'success' | 'pending' | 'error' | 'closed';

interface SnapCallbacks {
  onSuccess: () => void;
  onPending: () => void;
  onError: () => void;
  onClose: () => void;
}
declare global {
  interface Window {
    snap?: { pay(token: string, callbacks: SnapCallbacks): void };
  }
}

let loading: Promise<boolean> | null = null;

/**
 * Loads Midtrans snap.js once, from the same host as the payment page the API got (Sandbox or
 * Production): newer Sandbox keys no longer start with "SB-", so the key cannot tell. False when it
 * cannot load.
 */
function loadSnap(clientKey: string, redirectUrl: string): Promise<boolean> {
  if (window.snap) return Promise.resolve(true);
  loading ??= new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = new URL('/snap/snap.js', redirectUrl).href;
    script.dataset.clientKey = clientKey;
    script.async = true;
    script.onload = () => resolve(Boolean(window.snap));
    script.onerror = () => {
      script.remove();
      loading = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * Opens the Midtrans payment popup for a Snap token. Without the client key, or when snap.js cannot
 * load (blocked, offline), it goes to the gateway's payment page instead, which returns to the
 * finish URL afterwards.
 */
export function useSnap() {
  const clientKey = useRuntimeConfig().public.midtransClientKey as string;

  async function pay(token: string, redirectUrl: string): Promise<SnapResult> {
    if (!clientKey || !(await loadSnap(clientKey, redirectUrl)) || !window.snap) {
      window.location.assign(redirectUrl);
      return new Promise(() => {}); // the page is leaving
    }
    return new Promise<SnapResult>((resolve) => {
      window.snap!.pay(token, {
        onSuccess: () => resolve('success'),
        onPending: () => resolve('pending'),
        onError: () => resolve('error'),
        onClose: () => resolve('closed'),
      });
    });
  }

  return { pay };
}
