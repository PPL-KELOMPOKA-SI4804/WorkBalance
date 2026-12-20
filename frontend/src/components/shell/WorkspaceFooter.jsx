import { Scale } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { WORKSPACE_META_BY_ROLE } from './shellConfig';

export function RegulatoryFooter({ collapsed }) {
  if (collapsed) {
    return (
      <div className="flex justify-center border-t border-sidebar-border py-2.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex size-8 items-center justify-center rounded-[6px] text-muted-foreground">
              <Scale className="size-4" aria-hidden="true" />
            </div>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            PP No. 35/2021 · 40j normal, maks 18j lembur/minggu
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="border-t border-sidebar-border px-3 py-2.5">
      <div
        className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums"
        title="PP No. 35/2021 · 40j normal, maks 18j lembur/minggu"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Scale aria-hidden="true" className="size-3.5 shrink-0 text-[var(--ds-icon-brand)]" />
          <span className="truncate">PP 35/2021 · Maks 18j/mg</span>
        </span>
        <kbd className="hidden shrink-0 rounded-[4px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-muted-foreground lg:inline">
          Ctrl [
        </kbd>
      </div>
    </div>
  );
}

export function WorkspaceFooter({ role }) {
  const roleTitle = WORKSPACE_META_BY_ROLE[role]?.title || 'Ruang Kerja';

  return (
    <footer className="mt-auto border-t border-border/70 bg-[color-mix(in_srgb,var(--ds-surface)_72%,transparent)] print:hidden">
      <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2.5 text-[11.5px] text-muted-foreground sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-semibold text-foreground">WorkBalance</span>
          <span aria-hidden="true" className="text-[var(--ds-icon-subtlest)]">
            ·
          </span>
          <span>Decent Work, Better Life</span>
          <span aria-hidden="true" className="text-[var(--ds-icon-subtlest)]">
            ·
          </span>
          <span>{roleTitle}</span>
          <span aria-hidden="true" className="hidden text-[var(--ds-icon-subtlest)] sm:inline">
            ·
          </span>
          <span className="hidden tabular-nums sm:inline">PP No. 35/2021 · NFR-02</span>
        </div>

        <div className="hidden items-center gap-3 sm:inline-flex">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[4px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-foreground">
              Ctrl K
            </kbd>
            <span>Cari</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[4px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-foreground">
              Ctrl [
            </kbd>
            <span>Sidebar</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
