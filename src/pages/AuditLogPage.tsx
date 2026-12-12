import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { AuditLogEntry } from '../types/finops';
import { formatDateTime } from '../utils/format';
import { Badge } from '../components/ui/StatusBadge';
import { SearchInput, downloadCsv, usePagination } from '../components/ui/DataTableControls';

export const AuditLogPage: React.FC = () => {
  const { auditLog } = useFinOps();
  const [search, setSearch] = useState('');
  const [actorFilter, setActorFilter] = useState<'all' | AuditLogEntry['actorType']>('all');
  const [entityFilter, setEntityFilter] = useState<'all' | AuditLogEntry['entityType']>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLog
      .filter((a) => (actorFilter === 'all' ? true : a.actorType === actorFilter))
      .filter((a) => (entityFilter === 'all' ? true : a.entityType === entityFilter))
      .filter(
        (a) =>
          !q ||
          a.id.toLowerCase().includes(q) ||
          a.actor.toLowerCase().includes(q) ||
          a.action.toLowerCase().includes(q) ||
          a.entityId.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q)
      );
  }, [auditLog, actorFilter, entityFilter, search]);

  const handleExport = () => {
    downloadCsv(
      'finops-audit-trail.csv',
      ['Audit ID', 'Timestamp', 'Actor', 'Action', 'Entity', 'Summary', 'Hash'],
      filtered.map((a) => [
        a.id,
        a.timestamp,
        a.actor,
        a.action,
        `${a.entityType}:${a.entityId}`,
        a.summary,
        a.verificationHash,
      ])
    );
  };

  const auditPage = usePagination(filtered, [search, actorFilter, entityFilter].join());
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search audit ID, actor, entity ID, action…"
            className="w-full sm:w-80"
          />
          <select
            aria-label="Filter by actor type"
            value={actorFilter}
            onChange={(e) =>
              setActorFilter(e.target.value as 'all' | AuditLogEntry['actorType'])
            }
            className="h-8 rounded border border-hairline bg-white px-2.5 text-sm text-soft"
          >
            <option value="all">All actors</option>
            <option value="human">Approvers</option>
            <option value="agent">FinOps Agents</option>
          </select>
          <select
            aria-label="Filter by entity type"
            value={entityFilter}
            onChange={(e) =>
              setEntityFilter(e.target.value as 'all' | AuditLogEntry['entityType'])
            }
            className="h-8 rounded border border-hairline bg-white px-2.5 text-sm text-soft"
          >
            <option value="all">All records</option>
            <option value="Approval">Approvals</option>
            <option value="Exception">Exceptions</option>
            <option value="ReconciliationRun">Reconciliation runs</option>
            <option value="Settings">Settings</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-sm font-medium text-soft hover:bg-stone/40"
        >
          <Download className="h-3.5 w-3.5 text-muted" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="border-t border-ink">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline text-xs font-medium text-muted">
              <tr>
                <th className="px-4 py-2.5">ID and time</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action & Entity</th>
                <th className="px-4 py-2.5">What changed</th>
                <th className="px-4 py-2.5 text-right">Integrity hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {auditPage.pageRows.map((entry) => (
                <tr key={entry.id} className="hover:bg-stone/40">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-mono font-medium text-ink">{entry.id}</div>
                    <div className="font-mono text-xs text-muted">
                      {formatDateTime(entry.timestamp)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {entry.actorType === 'human' ? (
                        <Badge variant="blue">
                          {entry.actor}
                        </Badge>
                      ) : (
                        <Badge variant="slate">
                          {entry.actor}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-medium text-ink">
                      {entry.action}
                    </div>
                    <div className="font-mono text-xs text-muted">
                      {entry.entityType} · {entry.entityId}
                    </div>
                  </td>
                  <td className="px-4 py-3 max-w-md">
                    <div className="text-ink">{entry.summary}</div>
                    {(entry.beforeState || entry.afterState) && (
                      <div className="mt-1 font-mono text-xs text-muted">
                        {entry.beforeState ? `${entry.beforeState} → ` : ''}
                        {entry.afterState}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-muted">
                    {entry.verificationHash}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {auditPage.pager}
      </div>
    </div>
  );
};
