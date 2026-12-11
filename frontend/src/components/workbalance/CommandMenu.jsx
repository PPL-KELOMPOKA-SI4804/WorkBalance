import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ClipboardCheck,
  ClipboardList,
  Clock,
  HeartHandshake,
  ListChecks,
  MessageSquareWarning,
  Moon,
  Plus,
  ShieldAlert,
  Sun,
  Users,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { getDashboardItemForRole, getNavGroupsForRole } from '@/lib/navigation';
import { StatusBadge } from './StatusBadge';

const QUICK_ACTIONS_BY_ROLE = {
  admin: [
    {
      label: 'Buat Tugas Baru',
      to: '/admin/tasks',
      icon: ClipboardList,
      keywords: 'buat tambah tugas baru task create',
    },
    {
      label: 'Buat Penugasan Kerja',
      to: '/admin/task-assignments',
      icon: ClipboardCheck,
      keywords: 'buat tambah penugasan kerja assignment create',
    },
    {
      label: 'Catat Tindak Lanjut',
      to: '/admin/improvement-actions',
      icon: ListChecks,
      keywords: 'tindak lanjut improvement action baru',
    },
    {
      label: 'Tambah Pegawai Baru',
      to: '/admin/employees',
      icon: Users,
      keywords: 'tambah pegawai karyawan baru master',
    },
  ],
  manager: [
    {
      label: 'Buat Tugas Baru',
      to: '/manager/tasks',
      icon: ClipboardList,
      keywords: 'buat tambah tugas baru task create',
    },
    {
      label: 'Buat Penugasan Kerja',
      to: '/manager/task-assignments',
      icon: ClipboardCheck,
      keywords: 'buat tambah penugasan kerja assignment create',
    },
    {
      label: 'Catat Tindak Lanjut',
      to: '/manager/improvement-actions',
      icon: ListChecks,
      keywords: 'tindak lanjut improvement action baru',
    },
    {
      label: 'Lapor Insiden K3',
      to: '/manager/safety-incidents',
      icon: ShieldAlert,
      keywords: 'lapor insiden k3 keselamatan kerja baru',
    },
  ],
  employee: [
    {
      label: 'Catat Log Kerja',
      to: '/employee/work-logs',
      icon: Clock,
      keywords: 'catat log kerja jam kerja baru',
    },
    {
      label: 'Isi Survei Kondisi Kerja',
      to: '/employee/surveys',
      icon: HeartHandshake,
      keywords: 'isi survei kondisi kerja wellbeing',
    },
    {
      label: 'Lapor Masalah Kerja',
      to: '/employee/workplace-issues',
      icon: MessageSquareWarning,
      keywords: 'lapor masalah kerja kendala baru',
    },
    {
      label: 'Lapor Insiden K3',
      to: '/employee/safety-incidents',
      icon: ShieldAlert,
      keywords: 'lapor insiden k3 keselamatan kerja baru',
    },
  ],
};

function KeyHint({ children }) {
  return (
    <kbd className="rounded-[4px] border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground">
      {children}
    </kbd>
  );
}

export function CommandMenu({ open, onOpenChange, role }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const dashboardItem = getDashboardItemForRole(role);
  const groups = getNavGroupsForRole(role);
  const quickActions = QUICK_ACTIONS_BY_ROLE[role] || [];

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenChange?.(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const handleSelect = (path) => {
    onOpenChange?.(false);
    if (location.pathname !== path) {
      navigate(path);
    }
  };

  const handleToggleTheme = () => {
    toggleTheme();
    onOpenChange?.(false);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Pencarian Cepat WorkBalance"
      description="Cari modul, tindakan cepat, atau pengaturan tampilan."
    >
      <Command>
        <CommandInput
          id="wb-command-search"
          name="command_search"
          placeholder="Cari modul, tindakan, atau pengaturan..."
        />
        <CommandList className="max-h-80 px-1 py-1">
          <CommandEmpty>Modul atau tindakan tidak ditemukan.</CommandEmpty>
          {dashboardItem && (
            <CommandGroup heading="Utama">
              <CommandItem
                value={`${dashboardItem.label} ${dashboardItem.commandLabel} ${dashboardItem.keywords || ''}`}
                onSelect={() => handleSelect(dashboardItem.to)}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5">
                  <dashboardItem.icon className="size-4 text-muted-foreground" />
                  <span>{dashboardItem.commandLabel || dashboardItem.label}</span>
                </div>
                {location.pathname === dashboardItem.to ? (
                  <StatusBadge tone="info" label="Aktif" />
                ) : (
                  <KeyHint>Enter</KeyHint>
                )}
              </CommandItem>
            </CommandGroup>
          )}

          {quickActions.length > 0 && (
            <CommandGroup heading="Tindakan Cepat">
              {quickActions.map((action) => {
                const ActionIcon = action.icon;
                return (
                  <CommandItem
                    key={`quick-${action.to}`}
                    value={`${action.label} ${action.keywords}`}
                    onSelect={() => handleSelect(action.to)}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex size-5 items-center justify-center rounded-[4px] bg-[var(--ds-background-selected)] text-[var(--ds-text-selected)]">
                        <Plus className="size-3" />
                      </span>
                      <ActionIcon className="size-4 text-muted-foreground" />
                      <span>{action.label}</span>
                    </div>
                    <KeyHint>Enter</KeyHint>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          )}

          {groups.map((group) => (
            <CommandGroup key={group.id || group.label} heading={group.label}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to;
                return (
                  <CommandItem
                    key={item.to}
                    value={`${item.label} ${item.keywords || ''}`}
                    onSelect={() => handleSelect(item.to)}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="size-4 text-muted-foreground" />
                      <span>{item.label}</span>
                    </div>
                    {isActive ? (
                      <StatusBadge tone="info" label="Aktif" />
                    ) : (
                      <KeyHint>Enter</KeyHint>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          ))}

          <CommandSeparator />
          <CommandGroup heading="Tampilan">
            <CommandItem
              value="ganti tema dark mode light mode gelap terang"
              onSelect={handleToggleTheme}
              className="flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5">
                {isDark ? (
                  <Sun className="size-4 text-muted-foreground" />
                ) : (
                  <Moon className="size-4 text-muted-foreground" />
                )}
                <span>{isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}</span>
              </div>
              <KeyHint>Enter</KeyHint>
            </CommandItem>
          </CommandGroup>
        </CommandList>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-[var(--ds-surface-sunken)] px-3 py-2 text-[11px] text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <KeyHint>↑↓</KeyHint>
              <span>Navigasi</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyHint>Enter</KeyHint>
              <span>Buka</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyHint>Ctrl [</KeyHint>
              <span>Sidebar</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <KeyHint>Esc</KeyHint>
            <span>Tutup</span>
          </span>
        </div>
      </Command>
    </CommandDialog>
  );
}
