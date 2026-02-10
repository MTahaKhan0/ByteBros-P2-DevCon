'use client';

import { useState, useEffect } from 'react';
import { useWebAuthn } from '@/features/auth/useWebAuthn';
import type { WebAuthnDevice } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  Fingerprint,
  KeyRound,
  Plus,
  Trash2,
  Loader2,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { format } from 'date-fns';

export function DeviceManagement() {
  const {
    isSupported,
    isLoading,
    error,
    registerDevice,
    listDevices,
    removeDevice,
  } = useWebAuthn();

  const [devices, setDevices] = useState<WebAuthnDevice[]>([]);
  const [fetching, setFetching] = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);
  const [registerSuccess, setRegisterSuccess] = useState(false);

  const fetchDevices = async () => {
    try {
      setFetching(true);
      const data = await listDevices();
      setDevices(data);
    } catch {
      /* no devices */
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRegister = async () => {
    try {
      await registerDevice();
      setRegisterSuccess(true);
      setTimeout(() => setRegisterSuccess(false), 3000);
      fetchDevices();
    } catch {
      /* error shown via hook */
    }
  };

  const handleRemove = async (id: string) => {
    setRemoving(id);
    try {
      await removeDevice(id);
      setDevices((d) => d.filter((dev) => dev.id !== id));
    } catch {
      /* error */
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Device Security</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your FIDO2 security keys and biometric devices
          </p>
        </div>

        <button
          onClick={handleRegister}
          disabled={isLoading || !isSupported}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Register New Device
        </button>
      </div>

      {/* WebAuthn support notice */}
      {!isSupported && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div>
            <p className="font-medium text-amber-800">
              WebAuthn Not Supported
            </p>
            <p className="mt-0.5 text-sm text-amber-600">
              This browser does not support passwordless authentication. Use a
              modern browser like Chrome, Firefox, or Edge.
            </p>
          </div>
        </div>
      )}

      {/* Success */}
      {registerSuccess && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          <p className="font-medium text-emerald-800">
            Device registered successfully!
          </p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Devices list */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-800">Registered Devices</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {devices.length} device{devices.length !== 1 && 's'} registered
          </p>
        </div>

        {fetching ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          </div>
        ) : devices.length === 0 ? (
          <div className="py-12 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-400">
              No security devices registered
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Register a FIDO2 key or biometric to enable passwordless login
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {devices.map((device) => (
              <div
                key={device.id}
                className="flex items-center gap-4 px-5 py-4"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                  {device.deviceName?.toLowerCase().includes('phone') ||
                  device.deviceName?.toLowerCase().includes('mobile') ? (
                    <Smartphone className="h-5 w-5 text-blue-600" />
                  ) : device.deviceName?.toLowerCase().includes('finger') ||
                    device.deviceName?.toLowerCase().includes('touch') ? (
                    <Fingerprint className="h-5 w-5 text-blue-600" />
                  ) : (
                    <KeyRound className="h-5 w-5 text-blue-600" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-800">
                    {device.deviceName || 'Security Key'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Registered{' '}
                    {format(new Date(device.createdAt), 'MMM d, yyyy')}
                    {device.lastUsedAt && (
                      <>
                        {' · '}Last used{' '}
                        {format(new Date(device.lastUsedAt), 'MMM d, yyyy')}
                      </>
                    )}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-300">
                    ID: {device.credentialId.slice(0, 16)}…
                  </p>
                </div>

                <button
                  onClick={() => handleRemove(device.id)}
                  disabled={removing === device.id}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                  title="Revoke device"
                >
                  {removing === device.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
