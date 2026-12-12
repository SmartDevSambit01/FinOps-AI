import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  XCircle,
  Search,
  RefreshCw,
  ArrowRightCircle,
} from 'lucide-react';
import {
  AgentTaskStatus,
  ApprovalStatus,
  ExceptionSeverity,
  ExceptionStatus,
  MatchStatus,
} from '../../types/finops';
import { cn } from '../../utils/format';

interface BadgeProps {
  children: React.ReactNode;
  variant: 'green' | 'amber' | 'red' | 'blue' | 'slate';
  icon?: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeProps['variant'], string> = {
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const Badge: React.FC<BadgeProps> = ({ children, variant, icon, className }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border whitespace-nowrap leading-4',
      VARIANT_CLASSES[variant],
      className
    )}
  >
    {icon}
    {children}
  </span>
);

export const MatchStatusBadge: React.FC<{ status: MatchStatus }> = ({ status }) => {
  switch (status) {
    case 'matched':
      return (
        <Badge variant="green" icon={<CheckCircle2 className="h-3 w-3" />}>
          Matched
        </Badge>
      );
    case 'partial':
      return (
        <Badge variant="amber" icon={<Clock className="h-3 w-3" />}>
          Partial Match
        </Badge>
      );
    case 'duplicate':
      return (
        <Badge variant="red" icon={<Copy className="h-3 w-3" />}>
          Potential Duplicate
        </Badge>
      );
    case 'unmatched':
      return (
        <Badge variant="red" icon={<AlertCircle className="h-3 w-3" />}>
          Unmatched
        </Badge>
      );
  }
};

export const ExceptionSeverityBadge: React.FC<{ severity: ExceptionSeverity }> = ({ severity }) => {
  switch (severity) {
    case 'critical':
      return <Badge variant="red">Critical</Badge>;
    case 'high':
      return <Badge variant="amber">High</Badge>;
    case 'medium':
      return <Badge variant="blue">Medium</Badge>;
    case 'low':
      return <Badge variant="slate">Low</Badge>;
  }
};

export const ExceptionStatusBadge: React.FC<{ status: ExceptionStatus }> = ({ status }) => {
  switch (status) {
    case 'resolved':
      return (
        <Badge variant="green" icon={<CheckCircle2 className="h-3 w-3" />}>
          Verified & Resolved
        </Badge>
      );
    case 'pending_approval':
      return (
        <Badge variant="amber" icon={<Clock className="h-3 w-3" />}>
          Pending Approval
        </Badge>
      );
    case 'investigating':
      return (
        <Badge variant="blue" icon={<Search className="h-3 w-3" />}>
          Investigating
        </Badge>
      );
    case 'open':
      return (
        <Badge variant="red" icon={<AlertCircle className="h-3 w-3" />}>
          Open Exception
        </Badge>
      );
    case 'rejected':
      return (
        <Badge variant="red" icon={<XCircle className="h-3 w-3" />}>
          Rejected
        </Badge>
      );
  }
};

export const ApprovalStatusBadge: React.FC<{ status: ApprovalStatus }> = ({ status }) => {
  switch (status) {
    case 'VERIFIED':
      return (
        <Badge variant="green" icon={<CheckCircle2 className="h-3 w-3" />}>
          Verified
        </Badge>
      );
    case 'EXECUTED':
      return (
        <Badge variant="green" icon={<CheckCircle2 className="h-3 w-3" />}>
          Executed
        </Badge>
      );
    case 'APPROVED':
      return (
        <Badge variant="blue" icon={<CheckCircle2 className="h-3 w-3" />}>
          Approved
        </Badge>
      );
    case 'EXECUTING':
      return (
        <Badge variant="blue" icon={<RefreshCw className="h-3 w-3" />}>
          Executing
        </Badge>
      );
    case 'PENDING':
      return (
        <Badge variant="amber" icon={<Clock className="h-3 w-3" />}>
          Pending Approval
        </Badge>
      );
    case 'REJECTED':
      return (
        <Badge variant="red" icon={<XCircle className="h-3 w-3" />}>
          Rejected
        </Badge>
      );
    case 'EXECUTION_FAILED':
      return (
        <Badge variant="red" icon={<AlertCircle className="h-3 w-3" />}>
          Execution Failed
        </Badge>
      );
    case 'VERIFICATION_FAILED':
      return (
        <Badge variant="red" icon={<AlertCircle className="h-3 w-3" />}>
          Verification Failed
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge variant="slate" icon={<XCircle className="h-3 w-3" />}>
          Cancelled
        </Badge>
      );
  }
};

export const AgentStatusBadge: React.FC<{ status: AgentTaskStatus }> = ({ status }) => {
  switch (status) {
    case 'completed':
      return (
        <Badge variant="green" icon={<CheckCircle2 className="h-3 w-3" />}>
          Completed
        </Badge>
      );
    case 'handoff':
      return (
        <Badge variant="blue" icon={<ArrowRightCircle className="h-3 w-3" />}>
          Handoff
        </Badge>
      );
    case 'running':
      return (
        <Badge variant="blue" icon={<RefreshCw className="h-3 w-3" />}>
          Running
        </Badge>
      );
    case 'retrying':
      return (
        <Badge variant="amber" icon={<RefreshCw className="h-3 w-3" />}>
          Retrying
        </Badge>
      );
    case 'failed':
      return (
        <Badge variant="red" icon={<XCircle className="h-3 w-3" />}>
          Failed
        </Badge>
      );
  }
};
