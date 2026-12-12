import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { Badge } from '../components/ui/StatusBadge';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings } = useFinOps();
  const [form, setForm] = useState(settings);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.orgName.trim()) {
      setErrorMsg('Organisation legal name cannot be empty.');
      return;
    }
    if (!/^https?:\/\//i.test(form.trueForgePipelineEndpoint.trim())) {
      setErrorMsg('Orchestration endpoint must begin with http:// or https://.');
      return;
    }
    setErrorMsg(null);
    updateSettings(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-4xl">
      {/* Organisation Profile */}
      <div className="rounded border border-slate-200 bg-white p-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">Organisation Profile</h2>
          <p className="text-xs text-slate-500">
            Legal entity identifiers used for GSTIN validation, TDS Form 26Q matching, and audit attribution.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Registered Legal Name
            </label>
            <input
              type="text"
              value={form.orgName}
              onChange={(e) => setForm({ ...form, orgName: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Fiscal Year</label>
            <input
              type="text"
              value={form.fyLabel}
              onChange={(e) => setForm({ ...form, fyLabel: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Primary GSTIN</label>
            <input
              type="text"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Corporate PAN</label>
            <input
              type="text"
              value={form.pan}
              onChange={(e) => setForm({ ...form, pan: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Reconciliation & Approval Guardrails */}
      <div className="rounded border border-slate-200 bg-white p-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Matching Tolerances & Approval Guardrails
          </h2>
          <p className="text-xs text-slate-500">
            Control when FinOps agents auto-reconcile minor rounding vs escalate to Finance Manager approval.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Auto-Match Rounding Tolerance (₹)
            </label>
            <input
              type="number"
              min={0}
              max={1000}
              value={form.autoMatchToleranceInr}
              onChange={(e) =>
                setForm({ ...form, autoMatchToleranceInr: Number(e.target.value) || 0 })
              }
              className="h-9 w-full rounded border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Human Approval Threshold (₹)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={form.approvalThresholdInr}
              onChange={(e) =>
                setForm({ ...form, approvalThresholdInr: Number(e.target.value) || 0 })
              }
              className="h-9 w-full rounded border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Duplicate Detection Window (Days)
            </label>
            <input
              type="number"
              min={7}
              max={180}
              value={form.duplicateDetectionWindowDays}
              onChange={(e) =>
                setForm({
                  ...form,
                  duplicateDetectionWindowDays: Number(e.target.value) || 30,
                })
              }
              className="h-9 w-full rounded border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <label className="mt-4 flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.tdsAutoReconcileEnabled}
            onChange={(e) =>
              setForm({ ...form, tdsAutoReconcileEnabled: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
          />
          <span>
            Enable automated Section 194C / 194J TDS variance classification (always requires approval for journal posting)
          </span>
        </label>
      </div>

      {/* Connectors & TrueForge Runtime */}
      <div className="rounded border border-slate-200 bg-white p-5">
        <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              ERP Connectors & TrueForge Agent Runtime
            </h2>
            <p className="text-xs text-slate-500">
              Live integration endpoints for bank statement ingestion, ledger posting, and multi-agent execution.
            </p>
          </div>
          <Badge variant="green" icon={<CheckCircle2 className="h-3 w-3" />}>
            Pipeline Ready
          </Badge>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">ERP Connector</label>
            <input
              type="text"
              value={form.erpConnector}
              onChange={(e) => setForm({ ...form, erpConnector: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              TrueForge Orchestration Endpoint
            </label>
            <input
              type="text"
              value={form.trueForgePipelineEndpoint}
              onChange={(e) =>
                setForm({ ...form, trueForgePipelineEndpoint: e.target.value })
              }
              className="h-9 w-full rounded border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Policy & Connector Settings</span>
        </button>
      </div>
    </form>
  );
};
