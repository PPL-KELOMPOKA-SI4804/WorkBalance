import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { formatScore, formatWeek } from '@/lib/format';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { EMPLOYEE_QUICK_LINKS } from './dashboardUtils';

export default function EmployeeSidebarCards({ loading, riskRow, subIndicators }) {
  return (
    <div className="flex flex-col gap-6 xl:col-span-4">
      <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-6 shadow-[var(--ds-shadow-raised)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold tracking-[-0.02em] text-foreground">
            Profil Beban Kerja
          </h3>
          {riskRow?.period_week && (
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {formatWeek(riskRow.period_week)}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-9 w-full rounded-[6px]" />
            ))}
          </div>
        ) : subIndicators.length === 0 ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Skor minggu ini belum dihitung. Catat log kerja harian Anda.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {subIndicators.map((sub) => (
              <div key={sub.label} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-muted-foreground">{sub.label}</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatScore(sub.score || 0, '0.0', 1)}
                  </span>
                </div>
                <Progress
                  value={Math.min(100, Math.max(0, Number(sub.score || 0)))}
                  className="h-1.5"
                />
              </div>
            ))}
            {riskRow?.recommendation_note && (
              <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs leading-relaxed text-muted-foreground">
                {riskRow.recommendation_note}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)]">
        <div className="border-b border-border px-6 py-4">
          <h3 className="text-base font-bold tracking-[-0.02em] text-foreground">
            Aksi Cepat
          </h3>
        </div>
        <div className="divide-y divide-border">
          {EMPLOYEE_QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center justify-between gap-3 px-6 py-3.5 transition-all duration-150 hover:bg-hover-surface hover:shadow-[inset_3px_0_0_var(--ds-border-selected)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-muted text-muted-foreground transition-all duration-150 group-hover:scale-105 group-hover:bg-[var(--ds-background-selected)] group-hover:text-[var(--ds-text-selected)]">
                    <Icon className="size-4" />
                  </span>
                  <span className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-[var(--ds-link)]">
                    {item.title}
                  </span>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--ds-link)]" />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
