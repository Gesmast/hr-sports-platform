'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

interface AccessDeniedCardProps {
  pathname: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
}

export function AccessDeniedCard({
  pathname,
  userName,
  userEmail,
  userRole,
}: AccessDeniedCardProps) {
  const notifiedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || notifiedPathRef.current === pathname) return;
    notifiedPathRef.current = pathname;

    fetch('/api/admin/security-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userName,
        userEmail,
        userRole,
        pathname,
      }),
    }).catch(() => {});
  }, [pathname, userName, userEmail, userRole]);

  return (
    <div className="max-w-xl mx-auto mt-16 p-8 rounded-2xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-900 text-center space-y-4">
      <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-center justify-center mx-auto">
        <ShieldAlert className="w-5 h-5 text-red-600" />
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-widest text-red-600">
          Access Restricted
        </p>
        <h1 className="text-xl font-semibold text-[#1D1D1F] dark:text-white">
          Permission Denied
        </h1>
        <p className="text-sm text-[#6E6E73] leading-relaxed">
          You do not have the permission to view this. The owner will be notified of your actions.
        </p>
      </div>
      <div className="pt-2">
        <Link
          href="/"
          className="inline-block px-5 py-2.5 rounded-lg bg-[#1D1D1F] text-white text-xs font-medium hover:bg-black transition"
        >
          Return to My Dashboard
        </Link>
      </div>
    </div>
  );
}
