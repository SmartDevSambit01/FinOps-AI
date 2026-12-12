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
    <div className="fixed inset-0 z-50 !mt-0 flex justify-end bg-primary/30">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-hairline bg-white ">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
          <div className="flex items-center gap-2">
            {inspected.kind === 'bank' && <Landmark className="h-4 w-4 text-action" />}
            {inspected.kind === 'invoice' && <FileText className="h-4 w-4 text-action" />}
            {inspected.kind === 'po' && <ShoppingCart className="h-4 w-4 text-action" />}
            <h3 className="text-sm font-medium text-ink">
              {inspected.kind === 'bank' && `Bank transaction ${inspected.record.id}`}
              {inspected.kind === 'invoice' && `Supplier invoice ${inspected.record.invoiceNumber}`}
              {inspected.kind === 'po' && `Purchase order ${inspected.record.poNumber}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted hover:bg-stone hover:text-soft"
            aria-label="Close record inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {inspected.kind === 'bank' && (
            <>
              <div className="flex items-center justify-between rounded border border-hairline bg-stone/40 p-3.5">
                <div>
                  <div className="text-xs font-medium text-muted">
                    Amount paid
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-medium text-ink tabular-nums">
                    {formatINR(inspected.record.amount)}
                  </div>
                </div>
                <MatchStatusBadge status={inspected.record.status} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">UTR reference</dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink break-all">
                    {inspected.record.utr}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Channel and account</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {inspected.record.channel} · {inspected.record.bankAccount}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Counterparty</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {inspected.record.supplierName}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Transaction date</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {formatDateShort(inspected.record.date)}
                  </dd>
                </div>
              </dl>

              <div className="rounded border border-hairline p-3 text-sm">
                <div className="font-medium text-soft">Bank statement narration</div>
                <div className="mt-1 font-mono text-xs text-soft">
                  {inspected.record.narration}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-muted mb-2">
                  Linked supplier invoices ({inspected.record.linkedInvoiceIds.length})
                </h4>
                {inspected.record.linkedInvoiceIds.length === 0 ? (
                  <p className="text-sm text-muted border border-dashed border-hairline rounded p-3">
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
                            className="rounded border border-warn/25 bg-warn/5 px-3 py-2 text-sm text-warn font-mono"
                          >
                            Missing invoice record reference: {invId}
                          </div>
                        );
                      }
                      return (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between rounded border border-hairline px-3 py-2 text-sm"
                        >
                          <div>
                            <div className="font-mono font-medium text-ink">
                              {inv.invoiceNumber}
                            </div>
                            <div className="text-muted">
                              PO: {inv.poNumber || '-'} · GSTIN {inv.supplierGstin}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono font-medium text-ink tabular-nums">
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
              <div className="flex items-center justify-between rounded border border-hairline bg-stone/40 p-3.5">
                <div>
                  <div className="text-xs font-medium text-muted">
                    Invoice total
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-medium text-ink tabular-nums">
                    {formatINR(inspected.record.totalAmount)}
                  </div>
                </div>
                <MatchStatusBadge status={inspected.record.status} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Supplier name</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {inspected.record.supplierName}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Supplier GSTIN</dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">
                    {inspected.record.supplierGstin}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Taxable value / GST</dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                    {formatINR(inspected.record.baseAmount)} + {formatINR(inspected.record.gstAmount)}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">TDS due / HSN</dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">
                    {formatINR(inspected.record.tdsApplicable)} · HSN {inspected.record.hsnSac}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Linked PO</dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">
                    {inspected.record.poNumber || '-'}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Invoice and due date</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {formatDateShort(inspected.record.date)} to {formatDateShort(inspected.record.dueDate)}
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="text-sm font-medium text-muted mb-2">
                  Linked bank payments ({inspected.record.linkedBankTxnIds.length})
                </h4>
                {inspected.record.linkedBankTxnIds.length === 0 ? (
                  <p className="text-sm text-muted border border-dashed border-hairline rounded p-3">
                    No bank payment recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {inspected.record.linkedBankTxnIds.map((txnId) => {
                      const txn = bankTransactions.find((t) => t.id === txnId);
                      if (!txn) {
                        return (
                          <div
                            key={txnId}
                            className="rounded border border-warn/25 bg-warn/5 px-3 py-2 text-sm text-warn font-mono"
                          >
                            Missing bank transaction reference: {txnId}
                          </div>
                        );
                      }
                      return (
                        <div
                          key={txn.id}
                          className="flex items-center justify-between rounded border border-hairline px-3 py-2 text-sm"
                        >
                          <div>
                            <div className="font-mono font-medium text-ink">{txn.utr}</div>
                            <div className="text-muted">
                              {txn.channel} · {formatDateShort(txn.date)}
                            </div>
                          </div>
                          <div className="font-mono font-medium text-ink tabular-nums">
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
              <div className="flex items-center justify-between rounded border border-hairline bg-stone/40 p-3.5">
                <div>
                  <div className="text-xs font-medium text-muted">
                    PO value
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-medium text-ink tabular-nums">
                    {formatINR(inspected.record.totalAmount)}
                  </div>
                </div>
                <MatchStatusBadge status={inspected.record.status} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Supplier</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {inspected.record.supplierName}
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Category</dt>
                  <dd className="mt-0.5 font-medium text-ink">{inspected.record.category}</dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Ordered and received</dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">
                    {inspected.record.orderedQty} ordered / {inspected.record.receivedQty} received
                  </dd>
                </div>
                <div className="rounded border border-hairline p-2.5">
                  <dt className="text-muted">Unit rate / GRN ref</dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">
                    {formatINR(inspected.record.unitRate)} · {inspected.record.grnNumber}
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="text-sm font-medium text-muted mb-2">
                  Linked invoices
                </h4>
                <div className="space-y-2">
                  {inspected.record.linkedInvoiceIds.length === 0 ? (
                    <p className="text-sm text-muted border border-dashed border-hairline rounded p-3">
                      No supplier invoices linked to this purchase order.
                    </p>
                  ) : (
                    inspected.record.linkedInvoiceIds.map((invId) => {
                      const inv = invoices.find((i) => i.id === invId);
                      if (!inv) {
                        return (
                          <div
                            key={invId}
                            className="rounded border border-warn/25 bg-warn/5 px-3 py-2 text-sm text-warn font-mono"
                          >
                            Missing invoice record reference: {invId}
                          </div>
                        );
                      }
                      return (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between rounded border border-hairline px-3 py-2 text-sm"
                        >
                          <div>
                            <div className="font-mono font-medium text-ink">
                              {inv.invoiceNumber}
                            </div>
                            <div className="text-muted">{formatDateShort(inv.date)}</div>
                          </div>
                          <div className="font-mono font-medium text-ink tabular-nums">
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
            <div className="rounded border border-warn/25 bg-warn/5 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-medium text-warn">
                  <AlertTriangle className="h-4 w-4 text-warn" />
                  <span>Linked exception: {linkedException.id}</span>
                </div>
                <span className="font-mono text-sm font-medium text-warn tabular-nums">
                  {formatINR(linkedException.discrepancyAmount)} variance
                </span>
              </div>
              <p className="mt-1.5 text-sm text-warn">{linkedException.title}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('investigations', { exceptionId: linkedException.id });
                }}
                className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-warn/25 bg-white px-2.5 py-1 text-sm font-medium text-warn hover:bg-warn/5"
              >
                <span>Open investigation</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
