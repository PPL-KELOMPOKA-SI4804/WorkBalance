import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { formatScore } from '@/lib/format';
import { Button } from '@/components/ui/button';
import {
  IssueKeyChip,
  StatusBadge,
  TruncatedText,
} from '@/components/workbalance';
import { SEVERITY_TONES } from './dashboardUtils';

export default function ManagerActionableRow({
  priorityHighlights,
  issuesSummary,
  routePrefix,
  resolveContextualRoute,
}) {
  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="flex flex-col overflow-hidden rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)] lg:col-span-7">
        <div className="border-b border-border px-5 py-3.5">
          <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Prioritas Tim
          </h3>
        </div>

        <div className="flex-1 divide-y divide-border">
          {priorityHighlights.map((item) => {
            const sev = SEVERITY_TONES[item.severity] || SEVERITY_TONES.info;
            return (
              <Link
                key={item.id}
                to={resolveContextualRoute(item.action_route)}
                className="group flex flex-col gap-1.5 px-5 py-3.5 transition-colors duration-150 hover:bg-hover-surface hover:shadow-[inset_3px_0_0_var(--ds-border-selected)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <TruncatedText
                    text={item.title}
                    className="text-sm font-semibold text-foreground group-hover:text-[var(--ds-link)]"
                  />
                  <StatusBadge tone={sev.tone} label={sev.label} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <TruncatedText
                    as="p"
                    text={item.description}
                    className="text-xs text-muted-foreground"
                  />
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ds-link)]" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col overflow-hidden rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)] lg:col-span-5">
        <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
          <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Masalah Kerja
          </h3>
          <span className="text-xs font-semibold text-success tabular-nums">
            {formatScore(issuesSummary.counts.resolution_rate || 0, '0', 0)}% selesai
          </span>
        </div>

        <div className="grid grid-cols-3 divide-x divide-border border-b border-border py-3 text-center">
          <div>
            <p className="text-xs text-muted-foreground">Menunggu</p>
            <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">
              {issuesSummary.counts.open}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Ditangani</p>
            <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">
              {issuesSummary.counts.in_progress}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Selesai</p>
            <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">
              {issuesSummary.counts.resolved}
            </p>
          </div>
        </div>

        <div className="max-h-60 flex-1 divide-y divide-border overflow-y-auto">
          {issuesSummary.active_issues.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
              <CheckCircle2 className="size-5 text-success" />
              <p className="text-xs font-medium text-foreground">
                Tidak ada masalah aktif
              </p>
            </div>
          ) : (
            issuesSummary.active_issues.map((issue) => (
              <div
                key={issue.id}
                className="flex flex-col gap-1 px-5 py-3 transition-colors hover:bg-hover-surface/70"
              >
                <div className="flex items-center justify-between gap-2">
                  <TruncatedText
                    text={issue.category}
                    className="text-xs font-semibold text-foreground"
                  />
                  <StatusBadge status={issue.status} />
                </div>
                <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <TruncatedText
                    text={issue.reporter?.full_name || '-'}
                    className="truncate"
                  />
                  {issue.department?.code && (
                    <IssueKeyChip code={issue.department.code} size="sm" />
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border p-3.5">
          <Button variant="outline" size="sm" className="w-full" asChild>
            <Link to={`${routePrefix}/workplace-issues`}>
              Kelola Masalah
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
