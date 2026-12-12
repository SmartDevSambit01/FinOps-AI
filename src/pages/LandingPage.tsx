import React from 'react';
import { BrandMark } from '../components/ui/BrandMark';

const CATCHES = [
  ['TDS mismatch', 'Tax was deducted from the payment but the invoice is still booked gross.'],
  ['Duplicate invoice', 'The same goods are billed twice, so one copy has to be held before the payment run.'],
  ['Short supply', 'The invoice bills more units than the goods receipt note accepted.'],
  ['Rate variance', 'The invoice rate differs from the rate on the purchase order.'],
  ['Batch split', 'One bank transfer pays several invoices and needs allocating.'],
  ['Bank fee', 'A bank charge has no invoice behind it.'],
];

const AGENTS = [
  ['Orchestrator', 'Starts each run and hands work between agents.'],
  ['Data ingestion', 'Pulls bank statements, invoices and purchase orders.'],
  ['Reconciliation', 'Matches the three records and flags the gaps.'],
  ['Investigation', 'Collects evidence and states a likely root cause.'],
  ['Resolution', 'Drafts the fix and asks a person to approve it.'],
  ['Reporting', 'Verifies the result and writes the run summary.'],
];

const cta =
  'inline-block rounded-full bg-primary px-6 py-3 text-sm text-white transition-colors hover:bg-black';
const wrap = 'mx-auto max-w-[1200px] px-4 sm:px-8';

/** Scrolls without touching the hash, which App uses to pick landing or dashboard. */
const jump = (id: string) => () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

export const LandingPage: React.FC = () => (
  <div className="bg-white text-ink">
    <header className={`${wrap} flex h-20 items-center justify-between gap-4`}>
      <a href="#" className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight">
        <BrandMark className="h-7 w-7 shrink-0" />
        <span>FinOps AI</span>
      </a>
      <nav aria-label="Page" className="hidden gap-10 text-sm sm:flex">
        <button type="button" onClick={jump('catches')}>What it catches</button>
        <button type="button" onClick={jump('agents')}>How it works</button>
      </nav>
      <a href="#app" className={cta}>Open dashboard</a>
    </header>

    <main>
      <section className={`${wrap} pt-8 text-center sm:pt-12`}>
        <h1 className="mx-auto max-w-4xl text-balance text-5xl leading-none tracking-[-0.02em] sm:text-7xl">
          Match every payment to its invoice
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
          FinOps AI matches bank statements, supplier invoices and purchase orders, then holds
          sensitive ledger changes for a person to approve.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-8">
          <a href="#app" className={cta}>Open dashboard</a>
          <button type="button" onClick={jump('agents')} className="text-sm underline underline-offset-4">
            See how it works
          </button>
        </div>
        <div className="mt-12 rounded-lg bg-stone p-3 sm:p-6">
          <img
            src="/dashboard.webp"
            width={1600}
            height={1000}
            alt="The FinOps AI overview: unmatched amount, reconciliation progress and alerts"
            className="h-auto w-full rounded border border-hairline"
          />
        </div>
      </section>

      <section id="catches" className={`${wrap} py-16`}>
        <h2 className="max-w-2xl text-4xl leading-tight tracking-tight sm:text-5xl">
          What it catches
        </h2>
        <ul className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {CATCHES.map(([name, text]) => (
            <li key={name} className="border-t border-ink py-5">
              <h3 className="text-2xl">{name}</h3>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="agents" className="bg-forest py-16 text-white">
        <div className={wrap}>
          <h2 className="max-w-2xl text-4xl leading-tight tracking-tight sm:text-5xl">
            What the six agents do
          </h2>
          <p className="mt-4 max-w-xl text-lg text-white/70">
            You can see each tool call, retry and handoff on the timeline. Approvals are recorded in the audit log.
          </p>
          <ol className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS.map(([name, text]) => (
              <li key={name} className="border-t border-white/20 py-5">
                <h3 className="text-2xl">{name}</h3>
                <p className="mt-2 text-white/70">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${wrap} flex flex-col items-start gap-6 py-14 sm:flex-row sm:items-center sm:justify-between`}>
        <h2 className="text-4xl leading-tight tracking-tight sm:text-5xl">Check this month's books</h2>
        <a href="#app" className={`${cta} shrink-0`}>Open dashboard</a>
      </section>
    </main>

    <footer className="bg-primary py-8 text-white">
      <div className={`${wrap} flex flex-wrap items-center justify-between gap-4`}>
        <span className="flex items-center gap-2.5 font-display text-2xl font-medium tracking-tight">
          <BrandMark variant="inverse" className="h-7 w-7 shrink-0" />
          <span>FinOps AI</span>
        </span>
        <span className="text-sm text-white/60">The dashboard preview shows sample data.</span>
      </div>
    </footer>
  </div>
);
