import { Info } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export function Nfr02PrivacyCue({ isEmployee, compact = false }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <Info className="size-3.5 shrink-0 text-primary" />
          {compact ? (
            <>
              <span>NFR-02</span>
              <span className="hidden lg:inline">· Agregat per departemen</span>
            </>
          ) : (
            <span>Privasi NFR-02: Agregat per departemen</span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs text-xs leading-relaxed">
        {isEmployee
          ? 'Jawaban dan komentar Anda bersifat rahasia. Manajemen hanya melihat statistik agregat (AVG & COUNT) per departemen.'
          : 'Hanya menampilkan statistik agregat (AVG & COUNT) per departemen tanpa identitas, skor per individu, maupun komentar responden.'}
      </TooltipContent>
    </Tooltip>
  );
}
