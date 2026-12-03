'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

interface OrderCustomerActionsProps {
  orderId: string;
  holdNote: string | null;
}

export function OrderCustomerActions({ orderId, holdNote }: OrderCustomerActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const respond = async (response: 'accept' | 'decline') => {
    setBusy(response);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/customer-response`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ response }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save response');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-[#F5F5F7] p-6 space-y-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-[#6E6E73]">
          Status: Action Needed
        </p>
        <h2 className="text-lg font-semibold text-[#1D1D1F] mt-1">
          Factory Material Update
        </h2>
        <p className="text-sm text-[#1D1D1F] mt-2 leading-relaxed">
          {holdNote || 'Our factory team suggested an alternative fabric or colorway option for your order.'}
        </p>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => respond('accept')}
          className="px-5 py-2.5 rounded-lg bg-[#1D1D1F] hover:bg-black text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50"
        >
          {busy === 'accept' && <Loader2 className="w-4 h-4 animate-spin" />}
          Accept Suggested Option
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => respond('decline')}
          className="px-5 py-2.5 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#1D1D1F] text-[#1D1D1F] text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50"
        >
          {busy === 'decline' && <Loader2 className="w-4 h-4 animate-spin" />}
          Decline & Cancel Order
        </button>
      </div>
    </div>
  );
}
