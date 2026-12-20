import { Link } from 'react-router-dom';
import {
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Scale,
  Search,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Spinner } from '@/components/ui/spinner';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  BrandLogo,
  StatusBadge,
  ThemeSwitch,
} from '@/components/workbalance';

export function WorkspaceTopBar({
  user,
  roleLabel,
  roleTone,
  fullName,
  initials,
  employeeCode,
  departmentName,
  quickCreateItems,
  currentPathname,
  collapsed,
  loggingOut,
  onToggleCollapsed,
  onOpenMobile,
  onOpenCommand,
  onNavigate,
  onLogout,
}) {
  return (
    <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between gap-3 border-b border-border bg-[var(--ds-surface)] px-3 sm:px-4 print:hidden">
      {/* Left Zone: Mobile Trigger + Desktop Collapse Toggle + Brand */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="lg:hidden"
          onClick={onOpenMobile}
          aria-label="Buka navigasi"
        >
          <Menu className="size-4" />
        </Button>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              className="hidden text-muted-foreground hover:text-foreground lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            <span className="inline-flex items-center gap-2">
              <span>{collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}</span>
              <kbd className="rounded-[3px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-foreground">
                Ctrl [
              </kbd>
            </span>
          </TooltipContent>
        </Tooltip>

        <Link
          to="/"
          className="flex min-w-0 items-center rounded-[6px] px-1.5 py-1 transition-colors hover:bg-hover-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]"
          aria-label="Beranda WorkBalance"
        >
          <BrandLogo variant="compact" className="hidden min-[400px]:inline-flex" />
          <BrandLogo variant="mark" className="min-[400px]:hidden" />
        </Link>
      </div>

      {/* Center Zone: Wide Jira Command Search + Primary + Buat */}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2 max-w-[680px]">
        <button
          type="button"
          onClick={onOpenCommand}
          aria-label="Cari modul, halaman, atau tindakan"
          className="hidden h-8 flex-1 max-w-[480px] items-center justify-between gap-2 rounded-[6px] border border-[var(--ds-border-input-search)] bg-[var(--ds-background-input)] px-2.5 text-sm text-muted-foreground transition-colors hover:border-hover-border hover:bg-[var(--ds-background-input-hovered)] hover:text-foreground focus-visible:border-[var(--ds-border-focused)] focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]/30 focus-visible:outline-none md:flex"
        >
          <span className="inline-flex min-w-0 items-center gap-2 truncate">
            <Search
              aria-hidden="true"
              className="size-3.5 shrink-0 text-[var(--ds-icon-subtlest)]"
            />
            <span className="truncate text-[13px]">
              Cari modul, halaman, atau tindakan...
            </span>
          </span>
          <kbd className="shrink-0 rounded-[4px] border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] leading-none font-normal text-foreground">
            Ctrl K
          </kbd>
        </button>

        {quickCreateItems.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" size="sm" className="h-8 gap-1.5 px-3 font-semibold">
                <Plus className="size-4" />
                <span>Buat</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-64">
              <DropdownMenuLabel className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Tindakan Cepat ({roleLabel})
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {quickCreateItems.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <DropdownMenuItem
                      key={item.to}
                      onSelect={() => {
                        if (currentPathname !== item.to) {
                          onNavigate(item.to);
                        }
                      }}
                      className="items-start gap-2.5 py-2"
                    >
                      <ItemIcon className="mt-0.5 size-4 shrink-0 text-[var(--ds-icon-brand)]" />
                      <div className="flex min-w-0 flex-col">
                        <span className="text-[13px] font-medium text-foreground">
                          {item.label}
                        </span>
                        <span className="line-clamp-1 text-[11px] text-muted-foreground">
                          {item.description}
                        </span>
                      </div>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Right Zone: Mobile Search + Compliance Badge + ThemeSwitch + User Profile */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onOpenCommand}
          aria-label="Cari modul"
          className="text-muted-foreground hover:text-foreground md:hidden"
        >
          <Search className="size-4" />
        </Button>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Info Kepatuhan PP No. 35/2021"
              className="hidden text-muted-foreground hover:text-foreground sm:inline-flex"
            >
              <Scale className="size-4 text-[var(--ds-icon-brand)]" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            PP No. 35/2021: 40j normal/minggu, maks 4j lembur/hari & 18j/minggu
          </TooltipContent>
        </Tooltip>

        <ThemeSwitch />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Menu akun ${fullName}`}
              className="flex items-center gap-2 rounded-[6px] px-1.5 py-1 text-left transition-colors hover:bg-hover-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]"
            >
              <Avatar className="size-8 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="hidden max-w-[136px] flex-col md:flex">
                <span className="truncate text-xs leading-tight font-semibold text-foreground">
                  {fullName}
                </span>
                <span className="truncate text-[11px] leading-tight text-muted-foreground">
                  {roleLabel}
                </span>
              </div>
              <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="flex flex-col gap-1.5 font-normal">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-foreground">
                  {fullName}
                </span>
                <StatusBadge tone={roleTone} label={roleLabel} />
              </div>
              <span className="truncate text-xs text-muted-foreground">
                {user?.email}
              </span>
              {(employeeCode || departmentName) && (
                <span className="truncate text-xs text-muted-foreground">
                  {employeeCode && <span className="font-mono">{employeeCode}</span>}
                  {employeeCode && departmentName ? ' · ' : ''}
                  {departmentName}
                </span>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                disabled={loggingOut}
                onSelect={(event) => {
                  event.preventDefault();
                  onLogout();
                }}
              >
                {loggingOut ? (
                  <Spinner className="size-4" />
                ) : (
                  <LogOut className="size-4" />
                )}
                <span>{loggingOut ? 'Keluar...' : 'Keluar'}</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
