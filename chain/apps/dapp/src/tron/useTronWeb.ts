import { useCallback, useEffect, useState } from 'react';
import { DEPLOY } from '../config';
import type { TronWebLike } from './types';

declare global {
  interface Window {
    tronWeb?: TronWebLike;
    tronLink?: { ready?: boolean; request: (p: { method: string }) => Promise<unknown> };
  }
}

export function useTronWeb() {
  const [address, setAddress] = useState<string>('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>('');

  const refresh = useCallback(async () => {
    try {
      const tw = window.tronWeb;
      if (!tw?.ready) {
        setReady(false);
        setAddress('');
        return;
      }
      setReady(true);
      const base58 = tw.defaultAddress?.base58;
      setAddress(base58 || '');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
  }, [refresh]);

  const connect = async () => {
    setError('');
    if (window.tronLink?.request) {
      await window.tronLink.request({ method: 'tron_requestAccounts' });
    }
    await refresh();
  };

  const tronWeb: TronWebLike = ready && window.tronWeb ? window.tronWeb : ({} as TronWebLike);

  return { tronWeb, address, ready, error, connect, refresh, fullHost: DEPLOY.fullHost };
}
