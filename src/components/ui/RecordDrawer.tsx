import React from 'react';
import { X, ArrowUpRight, FileText, Landmark, ShoppingCart, AlertTriangle } from 'lucide-react';
import { useFinOps } from '../../store/finopsStore';
import { BankTransaction, PurchaseOrder, SupplierInvoice } from '../../types/finops';
import { formatDateShort, formatINR } from '../../utils/format';
import { MatchStatusBadge } from './StatusBadge';

export type InspectedRecord =
  | { kind: 'bank'; record: BankTransaction }
  | { kind: 'invoice'; record: SupplierInvoice }
  | { kind: 'po'; record: PurchaseOrder }
  | null;

interface RecordDrawerProps {
  inspected: InspectedRecord;
  onClose: () => void;
}

export const RecordDrawer: React.FC<RecordDrawerProps> = ({ inspected, onClose }) => {
  const { bankTransactions, invoices, exceptions, navigate } = useFinOps();

  if (!inspected) return null;

  let linkedExceptionId: string | undefined;
  if (inspected.kind === 'bank') linkedExceptionId = inspected.record.exceptionId;
  if (inspected.kind === 'invoice') linkedExceptionId = inspected.record.exceptionId;
  if (inspected.kind === 'po') {
    const relatedInv = invoices.find((i) => inspected.record.linkedInvoiceIds.includes(i.id));
    linkedExceptionId = relatedInv?.exceptionId;
  }

  const linkedException = linkedExceptionId
    ? exceptions.find((e) => e.id === linkedExceptionId)
    : undefined;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            {inspected.kind === 'bank' && <Landmark className="h-4 w-4 text-blue-700" />}
            {inspected.kind === 'invoice' && <FileText className="h-4 w-4 text-blue-700" />}
            {inspected.kind === 'po' && <ShoppingCart className="h-4 w-4 text-blue-700" />}
            <h3 className="text-sm font-semibold text-slate-900">
              {inspected.kind === 'bank' && `Bank Transaction ${inspected.record.id}`}
              {inspected.kind === 'invoice' && `Supplier Invoice ${inspected.record.invoiceNumber}`}
              {inspected.kind === 'po' && `Purchase Order ${inspected.record.poNumber}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close record inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {inspected.kind === 'bank' && (
            <>
              <div className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Settlement Amount
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {formatINR(inspected.record.amount)}
                  </div>
                </div>
                <MatchStatusBadge status={inspected.record.status} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">UTR Reference</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 break-all">
                    {inspected.record.utr}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Channel & Account</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {inspected.record.channel} · {inspected.record.bankAccount}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Counterparty</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {inspected.record.supplierName}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Transaction Date</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {formatDateShort(inspected.record.date)}
                  </dd>
                </div>
              </dl>

              <div className="rounded border border-slate-200 p-3 text-xs">
                <div className="font-medium text-slate-700">Bank Statement Narration</div>
                <div className="mt-1 font-mono text-[11px] text-slate-600">
                  {inspected.record.narration}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Linked Supplier Invoices ({inspected.record.linkedInvoiceIds.length})
                </h4>
                {inspected.record.linkedInvoiceIds.length === 0 ? (
                  <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded p-3">
                    No supplier invoice linked to this bank debit.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {inspected.record.linkedInvoiceIds.map((invId) => {
                      const inv = invoices.find((i) => i.id === invId);
                      if (!inv) {
                        return (
                          <div
                            key={invId}
                            className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 font-mono"
                          >
                            Missing invoice record reference: {invId}
                          </div>
                        );
                      }
                      return (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-mono font-medium text-slate-900">
                              {inv.invoiceNumber}
                            </div>
                            <div className="text-slate-500">
                              PO: {inv.poNumber || '—'} · GSTIN {inv.supplierGstin}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono font-medium text-slate-900 tabular-nums">
                              {formatINR(inv.totalAmount)}
                            </div>
                            <MatchStatusBadge status={inv.status} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {inspected.kind === 'invoice' && (
            <>
              <div className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Invoice Gross Total
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {formatINR(inspected.record.totalAmount)}
                  </div>
                </div>
                <MatchStatusBadge status={inspected.record.status} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Supplier Name</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {inspected.record.supplierName}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Supplier GSTIN</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {inspected.record.supplierGstin}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Taxable Base / GST</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    {formatINR(inspected.record.baseAmount)} + {formatINR(inspected.record.gstAmount)}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">TDS Applicable / HSN</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {formatINR(inspected.record.tdsApplicable)} · HSN {inspected.record.hsnSac}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Linked PO</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {inspected.record.poNumber || '—'}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Invoice / Due Date</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {formatDateShort(inspected.record.date)} → {formatDateShort(inspected.record.dueDate)}
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Linked Bank Settlements ({inspected.record.linkedBankTxnIds.length})
                </h4>
                {inspected.record.linkedBankTxnIds.length === 0 ? (
                  <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded p-3">
                    No bank remittance recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {inspected.record.linkedBankTxnIds.map((txnId) => {
                      const txn = bankTransactions.find((t) => t.id === txnId);
                      if (!txn) {
                        return (
                          <div
                            key={txnId}
                            className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 font-mono"
                          >
                            Missing bank transaction reference: {txnId}
                          </div>
                        );
                      }
                      return (
                        <div
                          key={txn.id}
                          className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-mono font-medium text-slate-900">{txn.utr}</div>
                            <div className="text-slate-500">
                              {txn.channel} · {formatDateShort(txn.date)}
                            </div>
                          </div>
                          <div className="font-mono font-medium text-slate-900 tabular-nums">
                            {formatINR(txn.amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {inspected.kind === 'po' && (
            <>
              <div className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Contracted PO Value
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {formatINR(inspected.record.totalAmount)}
                  </div>
                </div>
                <MatchStatusBadge status={inspected.record.status} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Supplier</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {inspected.record.supplierName}
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Category</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{inspected.record.category}</dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Ordered vs GRN Received</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {inspected.record.orderedQty} ordered / {inspected.record.receivedQty} received
                  </dd>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <dt className="text-slate-500">Unit Rate / GRN Ref</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {formatINR(inspected.record.unitRate)} · {inspected.record.grnNumber}
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Linked Purchase Orders / Invoices
                </h4>
                <div className="space-y-2">
                  {inspected.record.linkedInvoiceIds.length === 0 ? (
                    <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded p-3">
                      No supplier invoices linked to this purchase order.
                    </p>
                  ) : (
                    inspected.record.linkedInvoiceIds.map((invId) => {
                      const inv = invoices.find((i) => i.id === invId);
                      if (!inv) {
                        return (
                          <div
                            key={invId}
                            className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 font-mono"
                          >
                            Missing invoice record reference: {invId}
                          </div>
                        );
                      }
                      return (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-mono font-medium text-slate-900">
                              {inv.invoiceNumber}
                            </div>
                            <div className="text-slate-500">{formatDateShort(inv.date)}</div>
                          </div>
                          <div className="font-mono font-medium text-slate-900 tabular-nums">
                            {formatINR(inv.totalAmount)}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}

          {linkedException && (
            <div className="rounded border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  <span>Linked Exception: {linkedException.id}</span>
                </div>
                <span className="font-mono text-xs font-semibold text-amber-900 tabular-nums">
                  {formatINR(linkedException.discrepancyAmount)} variance
                </span>
              </div>
              <p className="mt-1.5 text-xs text-amber-800">{linkedException.title}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('investigations', { exceptionId: linkedException.id });
                }}
                className="mt-2.5 inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                <span>Open in Investigation Centre</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
