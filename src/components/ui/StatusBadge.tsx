import React from 'react';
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
  className?: string;
}

const DOT: Record<BadgeProps['variant'], string> = {
  green: 'bg-good',
  amber: 'bg-warn',
  red: 'bg-bad',
  blue: 'bg-action',
  slate: 'bg-muted',
};

export const Badge: React.FC<BadgeProps> = ({ children, variant, className }) => (
  <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-ink', className)}>
    <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', DOT[variant])} />
    {children}
  </span>
);

export const MatchStatusBadge: React.FC<{ status: MatchStatus }> = ({ status }) => {
  switch (status) {
    case 'matched':
      return (
        <Badge variant="green">
          Matched
        </Badge>
      );
    case 'partial':
      return (
        <Badge variant="amber">
          Partial match
        </Badge>
      );
    case 'duplicate':
      return (
        <Badge variant="red">
          Possible duplicate
        </Badge>
      );
    case 'unmatched':
      return (
        <Badge variant="red">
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
        <Badge variant="green">
          Resolved and verified
        </Badge>
      );
    case 'pending_approval':
      return (
        <Badge variant="amber">
          Waiting for approval
        </Badge>
      );
    case 'investigating':
      return (
        <Badge variant="blue">
          Investigating
        </Badge>
      );
    case 'open':
      return (
        <Badge variant="red">
          Open
        </Badge>
      );
    case 'rejected':
      return (
        <Badge variant="red">
          Rejected
        </Badge>
      );
  }
};

export const ApprovalStatusBadge: React.FC<{ status: ApprovalStatus }> = ({ status }) => {
  switch (status) {
    case 'VERIFIED':
      return (
        <Badge variant="green">
          Verified
        </Badge>
      );
    case 'EXECUTED':
      return (
        <Badge variant="green">
          Executed
        </Badge>
      );
    case 'APPROVED':
      return (
        <Badge variant="blue">
          Approved
        </Badge>
      );
    case 'EXECUTING':
      return (
        <Badge variant="blue">
          Executing
        </Badge>
      );
    case 'PENDING':
      return (
        <Badge variant="amber">
          Waiting for approval
        </Badge>
      );
    case 'REJECTED':
      return (
        <Badge variant="red">
          Rejected
        </Badge>
      );
    case 'EXECUTION_FAILED':
      return (
        <Badge variant="red">
          Failed to run
        </Badge>
      );
    case 'VERIFICATION_FAILED':
      return (
        <Badge variant="red">
          Verification failed
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge variant="slate">
          Cancelled
        </Badge>
      );
  }
};

export const AgentStatusBadge: React.FC<{ status: AgentTaskStatus }> = ({ status }) => {
  switch (status) {
    case 'completed':
      return (
        <Badge variant="green">
          Completed
        </Badge>
      );
    case 'handoff':
      return (
        <Badge variant="blue">
          Handoff
        </Badge>
      );
    case 'running':
      return (
        <Badge variant="blue">
          Running
        </Badge>
      );
    case 'retrying':
      return (
        <Badge variant="amber">
          Retrying
        </Badge>
      );
    case 'failed':
      return (
        <Badge variant="red">
          Failed
        </Badge>
      );
  }
};
