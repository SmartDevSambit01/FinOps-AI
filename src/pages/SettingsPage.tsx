import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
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
      setErrorMsg('The TrueForge endpoint must start with http:// or https://.');
      return;
    }
    setErrorMsg(null);
    updateSettings(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Organisation Profile */}
      <div className="border-t border-ink pt-4">
        <div className="border-b border-line pb-3">
          <h2 className="text-lg font-medium text-ink">Organisation</h2>
          <p className="text-sm text-muted">
            Used to check GSTINs, match TDS on Form 26Q and record who did what.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
          <div>
            <label className="block font-medium text-soft mb-1">
              Registered legal name
            </label>
            <input
              type="text"
              value={form.orgName}
              onChange={(e) => setForm({ ...form, orgName: e.target.value })}
              className="h-9 w-full rounded-xs border border-hairline px-3 text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-soft mb-1">Fiscal year</label>
            <input
              type="text"
              value={form.fyLabel}
              onChange={(e) => setForm({ ...form, fyLabel: e.target.value })}
              className="h-9 w-full rounded-xs border border-hairline px-3 text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-soft mb-1">Primary GSTIN</label>
            <input
              type="text"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              className="h-9 w-full rounded-xs border border-hairline px-3 font-mono text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-soft mb-1">Company PAN</label>
            <input
              type="text"
              value={form.pan}
              onChange={(e) => setForm({ ...form, pan: e.target.value })}
              className="h-9 w-full rounded-xs border border-hairline px-3 font-mono text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Reconciliation & Approval Guardrails */}
      <div className="border-t border-ink pt-4">
        <div className="border-b border-line pb-3">
          <h2 className="text-lg font-medium text-ink">
            Matching and approval limits
          </h2>
          <p className="text-sm text-muted">
            Decide when small rounding differences match automatically and when a Finance Manager has to approve.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
          <div>
            <label className="block font-medium text-soft mb-1">
              Auto-match rounding tolerance (₹)
            </label>
            <input
              type="number"
              min={0}
              max={1000}
              value={form.autoMatchToleranceInr}
              onChange={(e) =>
                setForm({ ...form, autoMatchToleranceInr: Number(e.target.value) || 0 })
              }
              className="h-9 w-full rounded-xs border border-hairline px-3 font-mono text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-soft mb-1">
              Approval needed above (₹)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={form.approvalThresholdInr}
              onChange={(e) =>
                setForm({ ...form, approvalThresholdInr: Number(e.target.value) || 0 })
              }
              className="h-9 w-full rounded-xs border border-hairline px-3 font-mono text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-soft mb-1">
              Duplicate check window (days)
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
              className="h-9 w-full rounded-xs border border-hairline px-3 font-mono text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>
        </div>

        <label className="mt-4 flex items-center gap-2.5 text-sm text-soft cursor-pointer">
          <input
            type="checkbox"
            checked={form.tdsAutoReconcileEnabled}
            onChange={(e) =>
              setForm({ ...form, tdsAutoReconcileEnabled: e.target.checked })
            }
            className="h-4 w-4 rounded border-hairline text-action focus:ring-action"
          />
          <span>
            Let the agents classify Section 194C and 194J TDS differences. Posting a journal still needs approval.
          </span>
        </label>
      </div>

      {/* Connectors & TrueForge Runtime */}
      <div className="border-t border-ink pt-4">
        <div className="border-b border-line pb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-medium text-ink">
              ERP and TrueForge connections
            </h2>
            <p className="text-sm text-muted">
              Where bank statements come from, where ledger entries go and where the agents run.
            </p>
          </div>
          <Badge variant="green">
            Ready
          </Badge>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
          <div>
            <label className="block font-medium text-soft mb-1">ERP connector</label>
            <input
              type="text"
              value={form.erpConnector}
              onChange={(e) => setForm({ ...form, erpConnector: e.target.value })}
              className="h-9 w-full rounded-xs border border-hairline px-3 text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-soft mb-1">
              TrueForge endpoint
            </label>
            <input
              type="text"
              value={form.trueForgePipelineEndpoint}
              onChange={(e) =>
                setForm({ ...form, trueForgePipelineEndpoint: e.target.value })
              }
              className="h-9 w-full rounded-xs border border-hairline px-3 font-mono text-sm text-ink focus:border-action/30 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded border border-bad/25 bg-bad/5 px-3 py-2 text-sm font-medium text-bad">
          {errorMsg}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-black"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save settings</span>
        </button>
      </div>
    </form>
  );
};
