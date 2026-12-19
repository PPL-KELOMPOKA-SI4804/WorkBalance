import { Layers } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { WORKSPACE_META_BY_ROLE } from './shellConfig';

export function WorkspaceContextHeader({ role, departmentName, collapsed }) {
  const meta = WORKSPACE_META_BY_ROLE[role] || {
    title: 'Ruang Kerja WorkBalance',
    icon: Layers,
  };
  const ContextIcon = meta.icon;
  const subtitle = departmentName || 'WorkBalance DSS';

  if (collapsed) {
    return (
      <div className="flex justify-center border-b border-sidebar-border py-2.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex size-8 items-center justify-center rounded-[6px] bg-[var(--ds-background-selected)] text-[var(--ds-text-selected)]">
              <ContextIcon className="size-4" aria-hidden="true" />
            </div>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            <div className="flex flex-col">
              <span className="font-semibold">{meta.title}</span>
              <span className="text-xs opacity-85">{subtitle}</span>
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 border-b border-sidebar-border px-3 py-2.5">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-[var(--ds-background-selected)] text-[var(--ds-text-selected)]">
        <ContextIcon className="size-4" aria-hidden="true" />
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] leading-4 font-semibold text-foreground">
          {meta.title}
        </span>
        <span className="truncate text-[11px] leading-4 text-[var(--ds-text-subtlest)]">
          {subtitle}
        </span>
      </div>
    </div>
  );
}
