'use client';

import React from 'react';
import { Wrench } from 'lucide-react';

export function UnderTheWorksCard({ roleLabel }: { roleLabel?: string }) {
  return (
    <div className="max-w-xl mx-auto mt-16 p-8 rounded-2xl border border-[#E5E7EB] bg-white dark:bg-slate-900 text-center space-y-4">
      <div className="w-12 h-12 rounded-xl bg-[#F5F5F7] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-center mx-auto">
        <Wrench className="w-5 h-5 text-[#1D1D1F] dark:text-white" />
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-widest text-[#6E6E73]">
          Status: Under the Works
        </p>
        <h1 className="text-xl font-semibold text-[#1D1D1F] dark:text-white">
          {roleLabel ? `${roleLabel} Dashboard` : 'Role Dashboard'} Under the Works
        </h1>
        <p className="text-sm text-[#6E6E73] leading-relaxed">
          This dedicated workspace is currently being finalized and will be enabled shortly.
        </p>
      </div>
    </div>
  );
}
