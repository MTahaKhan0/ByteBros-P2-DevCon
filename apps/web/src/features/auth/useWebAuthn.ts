'use client';

import { useCallback, useState } from 'react';
import {
  startRegistration,
  startAuthentication,
  browserSupportsWebAuthn,
} from '@simplewebauthn/browser';
import api from '@/lib/api';
import type { LoginResponse, WebAuthnDevice } from '@/lib/types';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const BASE = `${API}/api/v1`;

/* ─── useWebAuthn ────────────────────────────────────────────────────────── */
export function useWebAuthn() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSupported = typeof window !== 'undefined' && browserSupportsWebAuthn();

  /* ── Login (public — no JWT required) ─────────────────────────────────── */
  const loginWithPasskey = useCallback(
    async (email: string): Promise<LoginResponse> => {
      setIsLoading(true);
      setError(null);
      try {
        // 1. Get challenge
        const optRes = await fetch(`${BASE}/auth/webauthn/login/options`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        if (!optRes.ok) throw new Error((await optRes.json()).message || 'Options failed');
        const options = await optRes.json();

        // 2. Browser ceremony
        const assertion = await startAuthentication({ optionsJSON: options });

        // 3. Verify
        const verRes = await fetch(`${BASE}/auth/webauthn/login/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, response: assertion }),
        });
        if (!verRes.ok) throw new Error((await verRes.json()).message || 'Verification failed');
        return (await verRes.json()) as LoginResponse;
      } catch (err: any) {
        const msg = err?.message || 'WebAuthn login failed';
        setError(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  /* ── Register new device (requires JWT) ───────────────────────────────── */
  const registerDevice = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data: options } = await api.post('/auth/webauthn/register/options', {});
      const attestation = await startRegistration({ optionsJSON: options });
      const { data } = await api.post('/auth/webauthn/register/verify', {
        response: attestation,
      });
      return data;
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Registration failed';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /* ── Device management ────────────────────────────────────────────────── */
  const listDevices = useCallback(async (): Promise<WebAuthnDevice[]> => {
    const { data } = await api.get('/auth/devices');
    return data;
  }, []);

  const removeDevice = useCallback(async (deviceId: string) => {
    await api.delete(`/auth/devices/${deviceId}`);
  }, []);

  return {
    isSupported,
    isLoading,
    error,
    loginWithPasskey,
    registerDevice,
    listDevices,
    removeDevice,
  };
}
