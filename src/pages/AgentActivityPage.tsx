import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { AgentName, AgentTaskStatus } from '../types/finops';
import { cn, formatDateTime } from '../utils/format';
import { AgentStatusBadge } from '../components/ui/StatusBadge';
import { SearchInput } from '../components/ui/DataTableControls';

const AGENTS: AgentName[] = [
  'Orchestrator Agent',
  'Data Ingestion Agent',
  'Reconciliation Agent',
  'Investigation Agent',
  'Resolution Agent',
  'Reporting Agent',
];

export const AgentActivityPage: React.FC = () => {
  const { agentActivity } = useFinOps();
  const [selectedAgent, setSelectedAgent] = useState<'all' | AgentName>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AgentTaskStatus>('all');
  const [search, setSearch] = useState('');

  const agentStats = useMemo(() => {
    return AGENTS.map((agent) => {
      const events = agentActivity.filter((e) => e.agent === agent);
      const retries = events.reduce((s, e) => s + e.retries, 0);
      const errors = events.filter((e) => e.errorMessage).length;
      const lastEvent = events[0];
      return { agent, count: events.length, retries, errors, lastEvent };
    });
  }, [agentActivity]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return agentActivity
      .filter((e) => (selectedAgent === 'all' ? true : e.agent === selectedAgent))
      .filter((e) => (statusFilter === 'all' ? true : e.status === statusFilter))
      .filter(
        (e) =>
          !q ||
          e.task.toLowerCase().includes(q) ||
          e.runId.toLowerCase().includes(q) ||
          (e.entityRef || '').toLowerCase().includes(q) ||
          e.toolCalls.some((tc) => tc.name.toLowerCase().includes(q))
      );
  }, [agentActivity, selectedAgent, statusFilter, search]);

  return (
    <div className="space-y-8">
      {/* 6-Agent Fleet Overview */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {agentStats.map((stat) => {
          const isSelected = selectedAgent === stat.agent;
          return (
            <button
              key={stat.agent}
              type="button"
              onClick={() =>
                setSelectedAgent((prev) => (prev === stat.agent ? 'all' : stat.agent))
              }
              className={cn(
                'rounded border p-3 text-left transition-colors',
                isSelected
                  ? 'border-primary bg-wash'
                  : 'border-hairline bg-white hover:border-hairline'
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="h-2 w-2 rounded-full bg-good" />
                <span className="font-mono text-xs text-muted">
                  {stat.count} tasks
                </span>
              </div>
              <div className="mt-1.5 text-sm font-medium text-ink truncate">
                {stat.agent}
              </div>
              <div className="mt-2 flex items-center gap-2 font-mono text-xs text-muted">
                <span>{stat.retries} retries</span>
                <span>·</span>
                <span className={stat.errors > 0 ? 'text-warn font-medium' : ''}>
                  {stat.errors} fallback
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search tool call, run ID, task, or entity…"
            className="w-full sm:w-80"
          />
          <select
            aria-label="Filter by agent"
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value as 'all' | AgentName)}
            className="h-8 rounded border border-hairline bg-white px-2.5 text-sm text-soft"
          >
            <option value="all">All 6 Agents</option>
            {AGENTS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by task status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AgentTaskStatus)}
            className="h-8 rounded border border-hairline bg-white px-2.5 text-sm text-soft"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="handoff">Handoff</option>
            <option value="retrying">Retrying</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="text-sm text-muted">
          {filteredEvents.length} execution events
        </div>
      </div>

      {/* Execution Timeline */}
      <div className="border-t border-ink pt-4 space-y-4">
        {filteredEvents.map((ev) => (
          <div
            key={ev.id}
            className="border-b border-hairline pb-5 space-y-3"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-muted">
                  {ev.runId}
                </span>
                <span className="text-sm font-medium text-ink">{ev.agent}</span>
                <AgentStatusBadge status={ev.status} />
                {ev.handoffTo && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-action/30 bg-wash px-2 py-0.5 text-xs font-medium text-action">
                    <ArrowRight className="h-3 w-3" />
                    <span>{ev.handoffTo}</span>
                  </span>
                )}
                {ev.retries > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warn/25 bg-warn/5 px-2 py-0.5 font-mono text-xs text-warn">
                    <RefreshCw className="h-3 w-3" />
                    <span>{ev.retries} retry</span>
                  </span>
                )}
              </div>

              <div className="font-mono text-xs text-muted">
                {formatDateTime(ev.timestamp)} · {ev.durationMs}ms
              </div>
            </div>

            <div className="text-sm font-medium text-ink">{ev.task}</div>

            {ev.errorMessage && (
              <div className="flex items-start gap-2 rounded border border-warn/25 bg-warn/5 px-3 py-2 text-sm text-warn">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
                <span>{ev.errorMessage}</span>
              </div>
            )}

            {/* Tool Calls */}
            <div className="border-t border-line divide-y divide-line">
              {ev.toolCalls.map((tc, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-1 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <Terminal className="h-3.5 w-3.5 text-muted shrink-0" />
                    <span className="font-medium text-ink">{tc.name}</span>
                    <span className="text-muted">({tc.target})</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    {tc.status === 'ok' && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-good shrink-0" />
                    )}
                    {tc.status === 'retry' && (
                      <RefreshCw className="h-3.5 w-3.5 text-warn shrink-0" />
                    )}
                    {tc.status === 'error' && (
                      <AlertCircle className="h-3.5 w-3.5 text-bad shrink-0" />
                    )}
                    <span className="text-soft">{tc.result}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
