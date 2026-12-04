'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  Loader2,
  PackageCheck,
  RefreshCw,
  X,
} from 'lucide-react';

interface PendingOrderItem {
  id: string;
  design_title: string;
  design_sku: string | null;
  colorway_name: string | null;
  fabric_name: string | null;
  collar_name?: string | null;
  size_breakdown: Record<string, number>;
  quantity: number;
  unit_price: number;
  line_total: number;
  logo_url: string | null;
  customization_details?: Record<string, any>;
  customization_notes: string | null;
  roster?: Array<{
    id: string;
    player_name: string | null;
    player_number: string | null;
    size: string;
  }>;
}

interface PendingOrder {
  id: string;
  order_number: string;
  order_status: string;
  order_type: string;
  payment_status: string;
  total_quantity: number;
  items_total: number;
  shipping_total: number;
  total_amount: number;
  hold_note: string | null;
  created_at: string;
  shipping_address: Record<string, string>;
  profile?: {
    full_name: string | null;
    email: string | null;
    company_name: string | null;
    phone: string | null;
  };
  items?: PendingOrderItem[];
}

export default function PendingOrdersPage() {
  const [orders, setOrders] = useState<PendingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [shippingInputs, setShippingInputs] = useState<Record<string, string>>({});
  const [depositInputs, setDepositInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/orders/pending');
      const json = await res.json();
      setOrders(json.orders || []);
    } catch (err) {
      console.error('Failed to load pending orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const runDecision = async (orderId: string, body: Record<string, unknown>) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || 'Action failed');
        return;
      }
      await loadOrders();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Pending Order Approvals
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Verify fabric and colorway availability before confirming orders or creating factory jobs.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center text-sm text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <p className="text-sm text-slate-500">No orders waiting for material approval.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const isBusy = busyId === order.id;
            const customerName =
              order.profile?.full_name || order.shipping_address?.fullName || 'Customer';

            return (
              <div
                key={order.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                        #{order.order_number}
                      </h2>
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {order.order_status.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-500 uppercase">
                        {order.order_type} • {order.total_quantity} pcs
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      {customerName}
                      {order.profile?.company_name ? ` (${order.profile.company_name})` : ''} •{' '}
                      {order.profile?.email || order.shipping_address?.email || 'No email'} •{' '}
                      {order.shipping_address?.city}, {order.shipping_address?.country}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-500">Items Subtotal</div>
                    <div className="text-lg font-semibold text-slate-900 dark:text-white">
                      ${Number(order.items_total || order.total_amount || 0).toFixed(2)} USD
                    </div>
                    <div className="text-xs text-slate-500">Payment: {order.payment_status}</div>
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-3">
                  {(order.items || []).map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-medium text-sm text-slate-900 dark:text-white">
                          {item.design_title}{' '}
                          {item.design_sku ? <span className="text-slate-500">({item.design_sku})</span> : ''}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          {item.quantity} pcs × ${Number(item.unit_price).toFixed(2)}
                        </div>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-6 gap-y-1">
                        <span>Colorway: {item.colorway_name || 'Standard'}</span>
                        <span>Fabric: {item.fabric_name || 'Standard'}</span>
                        {item.collar_name && <span>Collar: {item.collar_name}</span>}
                        <span>
                          Sizes:{' '}
                          {Object.entries(item.size_breakdown || {})
                            .map(([k, v]) => `${k}:${v}`)
                            .join(', ')}
                        </span>
                      </div>
                      {item.customization_details && (
                        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-1">
                          {item.customization_details.nameStyle && item.customization_details.nameStyle.style !== 'None' && (
                            <div>
                              Name: {item.customization_details.nameStyle.style} • {item.customization_details.nameStyle.font} • {item.customization_details.nameStyle.color} ({item.customization_details.nameStyle.position})
                            </div>
                          )}
                          {item.customization_details.numberStyle && item.customization_details.numberStyle.style !== 'None' && (
                            <div>
                              Number: {item.customization_details.numberStyle.style} • {item.customization_details.numberStyle.font} • {item.customization_details.numberStyle.color} ({item.customization_details.numberStyle.position})
                            </div>
                          )}
                          {item.customization_details.teamName?.text && (
                            <div>
                              Team Name: &quot;{item.customization_details.teamName.text}&quot; • {item.customization_details.teamName.font} • {item.customization_details.teamName.color} ({item.customization_details.teamName.position})
                            </div>
                          )}
                          {item.customization_details.logos &&
                            Object.keys(item.customization_details.logos).length > 0 && (
                              <div className="flex flex-wrap gap-3">
                                {Object.entries(item.customization_details.logos).map(
                                  ([slot, fileObj]: [string, any]) => (
                                    <a
                                      key={slot}
                                      href={fileObj.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                                    >
                                      {slot}: {fileObj.name} <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )
                                )}
                              </div>
                            )}
                        </div>
                      )}
                      {item.customization_notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Notes: {item.customization_notes}
                        </p>
                      )}
                      {item.logo_url && (
                        <a
                          href={item.logo_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                        >
                          View Uploaded Artwork <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {item.roster && item.roster.length > 0 && (
                        <div className="text-xs text-slate-500 pt-1">
                          Roster attached: {item.roster.length} player entries
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Material Availability Hook */}
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-900 dark:text-white">Material Check:</strong> Verify fabric & colorway stock in store before confirming.
                  {order.hold_note && (
                    <div className="mt-1 text-amber-700 dark:text-amber-400">
                      Current Hold Note: {order.hold_note}
                    </div>
                  )}
                </div>

                {/* Actions */}
                {order.order_status === 'confirmed' ? (
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Deposit / Payment $ (0 if deferred)"
                      value={depositInputs[order.id] ?? ''}
                      onChange={(e) =>
                        setDepositInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-56"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        runDecision(order.id, {
                          action: 'record_payment_and_start',
                          amount: Number(depositInputs[order.id] || 0),
                        })
                      }
                      className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PackageCheck className="w-3.5 h-3.5" />}
                      Start Production & Create Job
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Shipping $ (optional)"
                        value={shippingInputs[order.id] ?? ''}
                        onChange={(e) =>
                          setShippingInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-36"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runDecision(order.id, {
                            action: 'approve',
                            shippingTotal: Number(shippingInputs[order.id] || 0),
                          })
                        }
                        className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve & Confirm
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 justify-end">
                      <input
                        placeholder="Alternative / decline note..."
                        value={noteInputs[order.id] ?? ''}
                        onChange={(e) =>
                          setNoteInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex-1 min-w-[180px]"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runDecision(order.id, {
                            action: 'hold',
                            holdNote: noteInputs[order.id] || '',
                          })
                        }
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-50"
                      >
                        <Clock className="w-3.5 h-3.5" /> Suggest Alternative
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runDecision(order.id, {
                            action: 'decline',
                            reason: noteInputs[order.id] || '',
                          })
                        }
                        className="px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-medium inline-flex items-center gap-1 hover:bg-red-50"
                      >
                        <X className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
