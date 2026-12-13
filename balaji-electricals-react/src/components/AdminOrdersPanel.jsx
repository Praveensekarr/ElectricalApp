import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, ChevronRight, MessageSquare, Download, Clock, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  adminListOrders,
  adminGetOrder,
  adminUpdateOrder,
  adminResendWhatsApp,
  adminDownloadInvoicePdf,
  describeError
} from '../api';
import { fmt, formatInvoiceDate, formatDateTime } from '../utils/format';

const STATUS_STYLES = {
  PLACED: 'bg-amber-50 text-amber-800',
  CONFIRMED: 'bg-sky-50 text-sky-800',
  DELIVERED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-rose-50 text-rose-700'
};

const PAYMENT_STYLES = {
  PENDING: 'bg-slate-100 text-slate-600',
  PAID: 'bg-emerald-50 text-emerald-700',
  REFUND_PENDING: 'bg-amber-100 text-amber-800',
  REFUNDED: 'bg-purple-50 text-purple-700'
};

const WA_STYLES = {
  SENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  OPTED_OUT: 'bg-slate-100 text-slate-500 border-slate-200'
};

const FILTERS = ['', 'PLACED', 'CONFIRMED', 'DELIVERED', 'CANCELLED'];
const PAGE_SIZE = 15;

/**
 * Store-manager order desk. Confirming an order deducts stock on the server; cancelling a confirmed
 * order returns it. Paid orders move to REFUND_PENDING on cancel and require a refund reference for REFUNDED.
 */
export default function AdminOrdersPanel({ addToast, onInventoryChanged }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [payPromptId, setPayPromptId] = useState(null);
  const [receivedAmountInput, setReceivedAmountInput] = useState('');
  const [refundPromptId, setRefundPromptId] = useState(null);
  const [refundRefInput, setRefundRefInput] = useState('');
  const requestCounter = useRef(0);

  const load = useCallback(async () => {
    const requestNo = ++requestCounter.current;
    setLoading(true);
    try {
      const result = await adminListOrders({ status: statusFilter || undefined, page, size: PAGE_SIZE });
      if (requestNo !== requestCounter.current) return;
      setData(result);
      setError('');
    } catch (err) {
      if (requestNo !== requestCounter.current) return;
      if (err.status !== 401) setError(describeError(err));
    } finally {
      if (requestNo === requestCounter.current) setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleDetail = async (order) => {
    if (expandedId === order.id) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(order.id);
    setDetail(null);
    try {
      setDetail(await adminGetOrder(order.id));
    } catch (err) {
      if (err.status !== 401) addToast(describeError(err), 'error');
    }
  };

  const applyUpdate = async (order, body, successMessage) => {
    setBusyId(order.id);
    try {
      const updated = await adminUpdateOrder(order.id, body);
      addToast(successMessage);
      setPayPromptId(null);
      setRefundPromptId(null);
      await load();
      if (expandedId === order.id) setDetail(updated);
      if (body.status === 'CONFIRMED' || body.status === 'CANCELLED') onInventoryChanged();
    } catch (err) {
      if (err.status !== 401) addToast(describeError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmOrder = (order) => {
    const docNo = order.invoiceNumber || order.orderRef;
    const defaultEta = order.estimatedDeliveryTime || 'Today by 5:00 PM (IST)';
    const eta = window.prompt(`Confirm order ${docNo}\n\nEstimated Delivery / Ready Time:`, defaultEta);
    if (eta === null) return;

    applyUpdate(
      order,
      { status: 'CONFIRMED', estimatedDeliveryTime: eta.trim() },
      `Order ${docNo} confirmed — stock deducted & WhatsApp invoice dispatched`
    );
  };

  const openMarkPaid = (order) => {
    setRefundPromptId(null);
    setPayPromptId(order.id);
    setReceivedAmountInput(String(order.grandTotal));
  };

  const submitMarkPaid = (order) => {
    const amt = Number(receivedAmountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      addToast('Enter a valid received amount.', 'error');
      return;
    }
    const docNo = order.invoiceNumber || order.orderRef;
    applyUpdate(
      order,
      { paymentStatus: 'PAID', receivedAmount: amt },
      order.status === 'CANCELLED'
        ? `Late payment of ₹${fmt(amt)} recorded for ${docNo} — refund due`
        : `Payment of ₹${fmt(amt)} verified for ${docNo}`
    );
  };

  const openMarkRefunded = (order) => {
    setPayPromptId(null);
    setRefundPromptId(order.id);
    setRefundRefInput('');
  };

  const submitMarkRefunded = (order) => {
    const ref = refundRefInput.trim();
    if (!ref) {
      addToast('Enter the refund reference / UTR.', 'error');
      return;
    }
    const docNo = order.invoiceNumber || order.orderRef;
    applyUpdate(
      order,
      { paymentStatus: 'REFUNDED', refundReference: ref },
      `Refund recorded for ${docNo} (Ref: ${ref})`
    );
  };

  const handleResendWhatsApp = async (orderId) => {
    setBusyId(orderId);
    try {
      await adminResendWhatsApp(orderId);
      addToast('WhatsApp notification queued for dispatch!', 'success');
      await load();
      if (expandedId === orderId) setDetail(await adminGetOrder(orderId));
    } catch (err) {
      if (err.status !== 401) addToast(describeError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadPdf = async (order) => {
    try {
      await adminDownloadInvoicePdf(order.id, order.invoiceNumber || order.orderRef);
    } catch (err) {
      if (err.status !== 401) addToast(describeError(err), 'error');
    }
  };

  const cancelOrder = (order) => {
    const docNo = order.invoiceNumber || order.orderRef;
    const paid = order.paymentStatus === 'PAID';
    const message = paid
      ? `Order ${docNo} is PAID (Invoice ${order.invoiceNumber || ''}). Cancelling will restock items (if confirmed), keep the invoice number intact (CA note: a GST credit note may be needed), and mark payment as REFUND_PENDING. Continue?`
      : `Cancel order ${docNo}?`;
    if (!window.confirm(message)) return;
    applyUpdate(
      order,
      { status: 'CANCELLED' },
      paid ? `Order ${docNo} cancelled — payment moved to REFUND_PENDING` : `Order ${docNo} cancelled`
    );
  };

  const orders = data ? data.content : [];

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-black text-slate-900">
          Customer Orders {data ? `(${data.totalElements})` : ''}
        </h3>
        <div className="flex items-center gap-2 flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f || 'ALL'}
              onClick={() => {
                setStatusFilter(f);
                setPage(0);
                setExpandedId(null);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                statusFilter === f
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-red-600'
              }`}
            >
              {f || 'ALL'}
            </button>
          ))}
          <button
            onClick={load}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200"
            aria-label="Refresh orders"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-3">
          <span>{error}</span>
          <button onClick={load} className="underline font-bold">Retry</button>
        </div>
      )}

      {!data && loading ? (
        <p className="text-xs text-slate-500 py-6 text-center">Loading orders…</p>
      ) : orders.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center">No orders found.</p>
      ) : (
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-400 uppercase">
              <th className="pb-2.5">Order / Invoice</th>
              <th className="pb-2.5">Customer</th>
              <th className="pb-2.5">Total ₹</th>
              <th className="pb-2.5">Status</th>
              <th className="pb-2.5">Payment</th>
              <th className="pb-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((order) => {
              const busy = busyId === order.id;
              const open = expandedId === order.id;
              const docLabel = order.invoiceNumber || order.orderRef;
              return (
                <React.Fragment key={order.id}>
                  <tr className="hover:bg-slate-50">
                    <td className="py-3 pr-2">
                      <button onClick={() => toggleDetail(order)} className="flex items-center gap-1 font-mono font-bold text-slate-900 hover:text-red-600">
                        <ChevronRight className={`w-3 h-3 transition-transform ${open ? 'rotate-90' : ''}`} />
                        {docLabel}
                      </button>
                      {order.invoiceNumber && order.orderRef && (
                        <div className="text-[10px] text-slate-500 font-mono pl-4">{order.orderRef}</div>
                      )}
                      <div className="text-[10px] text-slate-400 pl-4">{formatDateTime(order.createdAt)}</div>
                    </td>
                    <td className="py-3 pr-2">
                      <div className="font-semibold text-slate-800">{order.buyerName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{order.buyerPhone}</div>
                    </td>
                    <td className="py-3 font-black text-slate-900">
                      ₹{fmt(order.grandTotal)}
                      <div className="text-[9px] font-bold text-slate-500">
                        {order.paymentMethod === 'CASH_AT_STORE' ? 'CASH / STORE' : 'UPI'}
                      </div>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLES[order.status] || ''}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${PAYMENT_STYLES[order.paymentStatus] || ''}`}>
                        {order.paymentStatus === 'REFUND_PENDING' ? 'Refund due' : order.paymentStatus}
                      </span>
                      {order.paymentStatus === 'PENDING' && order.paymentReportedAt && (
                        <div className="mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[9px] font-bold inline-block">
                            UTR Reported{order.upiReference ? `: ${order.upiReference}` : ''}
                          </span>
                        </div>
                      )}
                      {order.paidBy && (
                        <div className="text-[9px] text-emerald-700 mt-0.5 font-mono">
                          ₹{fmt(order.paidAmount)} by {order.paidBy} • {formatDateTime(order.paidAt)}
                        </div>
                      )}
                      {order.refundedBy && (
                        <div className="text-[9px] text-purple-700 mt-0.5 font-mono">
                          Refunded by {order.refundedBy} ({order.refundReference})
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-right space-x-1 whitespace-nowrap">
                      {(order.status === 'PLACED') && (
                        <button
                          disabled={busy}
                          onClick={() => handleConfirmOrder(order)}
                          className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded font-bold text-[10px]"
                        >
                          Confirm
                        </button>
                      )}
                      {order.status === 'CONFIRMED' && (
                        <button
                          disabled={busy}
                          onClick={() => applyUpdate(order, { status: 'DELIVERED' }, `Order ${docLabel} delivered — WhatsApp update dispatched`)}
                          className="px-2 py-1 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded font-bold text-[10px]"
                        >
                          Delivered
                        </button>
                      )}
                      {order.paymentStatus === 'PENDING' && (
                        <button
                          disabled={busy}
                          onClick={() => openMarkPaid(order)}
                          className={
                            order.status === 'CANCELLED'
                              ? 'px-2 py-1 bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50 rounded font-bold text-[10px]'
                              : 'px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-50 rounded font-bold text-[10px]'
                          }
                        >
                          {order.status === 'CANCELLED' ? 'Record late payment (refund due)' : 'Mark Paid'}
                        </button>
                      )}
                      {order.paymentStatus === 'REFUND_PENDING' && (
                        <button
                          disabled={busy}
                          onClick={() => openMarkRefunded(order)}
                          className="px-2 py-1 bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-50 rounded font-bold text-[10px]"
                        >
                          Mark Refunded
                        </button>
                      )}
                      {(order.status === 'PLACED' || order.status === 'CONFIRMED') && (
                        <button
                          disabled={busy}
                          onClick={() => cancelOrder(order)}
                          className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-50 rounded font-bold text-[10px]"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>

                  {payPromptId === order.id && (
                    <tr className="bg-emerald-50/70">
                      <td colSpan={6} className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                          <span className="font-bold text-emerald-950">Received Amount (₹):</span>
                          <input
                            type="number"
                            step="0.01"
                            value={receivedAmountInput}
                            onChange={(e) => setReceivedAmountInput(e.target.value)}
                            className="w-28 py-1 px-2 border border-emerald-300 rounded-lg font-mono bg-white"
                          />
                          <button
                            disabled={busy}
                            onClick={() => submitMarkPaid(order)}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify &amp; Mark Paid
                          </button>
                          <button
                            onClick={() => setPayPromptId(null)}
                            className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg"
                          >
                            Close
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}

                  {refundPromptId === order.id && (
                    <tr className="bg-purple-50/70">
                      <td colSpan={6} className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                          <span className="font-bold text-purple-950">Refund Reference / UTR:</span>
                          <input
                            type="text"
                            placeholder="Enter bank / UPI refund ref"
                            value={refundRefInput}
                            onChange={(e) => setRefundRefInput(e.target.value)}
                            className="w-56 py-1 px-2 border border-purple-300 rounded-lg font-mono bg-white"
                          />
                          <button
                            disabled={busy}
                            onClick={() => submitMarkRefunded(order)}
                            className="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Save Refund
                          </button>
                          <button
                            onClick={() => setRefundPromptId(null)}
                            className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg"
                          >
                            Close
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}

                  {open && (
                    <tr className="bg-slate-50">
                      <td colSpan={6} className="px-4 py-3">
                        {!detail ? (
                          <span className="text-slate-500">Loading order…</span>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px]">
                            <div className="space-y-1">
                              <div><strong>Order Ref:</strong> <span className="font-mono">{detail.orderRef}</span></div>
                              <div><strong>Invoice No:</strong> <span className="font-mono">{detail.invoiceNumber || 'Not issued yet'}</span></div>
                              {detail.invoiceDate && (
                                <div><strong>Invoice date:</strong> {formatInvoiceDate(detail.invoiceDate)}</div>
                              )}
                              <div><strong>Address:</strong> {detail.buyer.address}</div>
                              <div><strong>Buyer GSTIN:</strong> <span className="font-mono">{detail.buyer.gstin || 'Unregistered'}</span></div>
                              <div><strong>Payment Method:</strong> {detail.paymentMethod}</div>
                              <div><strong>Fulfilment:</strong> {detail.fulfillment || '—'}</div>
                              {detail.upiReference && (
                                <div><strong>Customer UPI UTR:</strong> <span className="font-mono font-bold text-emerald-700">{detail.upiReference}</span></div>
                              )}
                              {detail.paidBy && (
                                <div><strong>Paid Audit:</strong> ₹{fmt(detail.paidAmount)} by {detail.paidBy} ({formatDateTime(detail.paidAt)})</div>
                              )}
                              {detail.refundReference && (
                                <div><strong>Refund Audit:</strong> {detail.refundReference} by {detail.refundedBy} ({formatDateTime(detail.refundedAt)})</div>
                              )}
                              {detail.estimatedDeliveryTime && (
                                <div className="text-amber-700 font-semibold flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>ETA: {detail.estimatedDeliveryTime}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-2 pt-1">
                                <span className="font-bold">WhatsApp:</span>
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${WA_STYLES[detail.whatsappStatus] || WA_STYLES.PENDING}`}>
                                  {detail.whatsappStatus || 'PENDING'}
                                </span>
                              </div>
                              <div className="pt-2 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleResendWhatsApp(detail.id)}
                                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-[10px] flex items-center gap-1 shadow-xs"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  Resend WhatsApp
                                </button>
                                <button
                                  type="button"
                                  disabled={!detail.invoiceNumber}
                                  onClick={() => handleDownloadPdf(detail)}
                                  title={detail.invoiceNumber ? 'Download PDF' : 'Available after payment/confirmation'}
                                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-[10px] flex items-center gap-1 shadow-xs"
                                >
                                  <Download className="w-3 h-3" />
                                  {detail.invoiceNumber ? 'Download PDF' : 'PDF Locked'}
                                </button>
                              </div>
                              <div className="pt-1 font-mono text-slate-600">
                                Taxable ₹{fmt(detail.pricing.taxableValue)} •{' '}
                                {Number(detail.pricing.igst) > 0
                                  ? `IGST ₹${fmt(detail.pricing.igst)}`
                                  : `CGST ₹${fmt(detail.pricing.cgst)} • SGST ₹${fmt(detail.pricing.sgst)}`}
                                {Number(detail.pricing.couponDiscount) > 0 &&
                                  ` • Coupon ${detail.pricing.couponCode} −₹${fmt(detail.pricing.couponDiscount)}`}
                              </div>
                            </div>
                            <table className="w-full text-left">
                              <thead>
                                <tr className="text-slate-400 uppercase text-[10px]">
                                  <th className="pb-1">Item</th>
                                  <th className="pb-1 text-center">Qty</th>
                                  <th className="pb-1 text-right">Rate</th>
                                  <th className="pb-1 text-right">Total</th>
                                </tr>
                              </thead>
                              <tbody>
                                {detail.pricing.lines.map((line) => (
                                  <tr key={line.productId}>
                                    <td className="py-0.5 pr-2">
                                      {line.name} <span className="text-slate-400 font-mono">{line.productId}</span>
                                    </td>
                                    <td className="py-0.5 text-center font-mono">{line.qty}</td>
                                    <td className="py-0.5 text-right font-mono">₹{fmt(line.unitPrice)}</td>
                                    <td className="py-0.5 text-right font-mono font-bold">₹{fmt(line.lineTotal)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      )}

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 text-xs">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold"
          >
            Previous
          </button>
          <span className="text-slate-500">
            Page {data.page + 1} of {data.totalPages}
          </span>
          <button
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
