import { useCallback, useEffect, useRef, useState } from 'react';
import { TableCell } from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { detectCellOverflowText } from '../TruncatedText';

const CELL_TOOLTIP_DELAY_MS = 150;

export function OverflowTooltipCell({
  as: CellComponent = TableCell,
  disabled = false,
  children,
  ...props
}) {
  const cellRef = useRef(null);
  const timerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [overflowText, setOverflowText] = useState('');

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  useEffect(() => {
    if (disabled) {
      clearTimer();
      setOpen(false);
    }
  }, [disabled, clearTimer]);

  const handleMouseEnter = useCallback(() => {
    clearTimer();
    if (disabled) return;
    const text = detectCellOverflowText(cellRef.current);
    if (!text) {
      setOpen(false);
      setOverflowText('');
      return;
    }
    setOverflowText(text);
    timerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, CELL_TOOLTIP_DELAY_MS);
  }, [clearTimer, disabled]);

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  return (
    <Tooltip open={open}>
      <TooltipTrigger asChild>
        <CellComponent
          ref={cellRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleClose}
          onMouseDown={handleClose}
          {...props}
        >
          {children}
        </CellComponent>
      </TooltipTrigger>
      {open && overflowText && (
        <TooltipContent
          side="top"
          align="start"
          sideOffset={6}
          className="max-w-sm whitespace-normal break-words px-3 py-2 text-xs leading-relaxed"
        >
          {overflowText}
        </TooltipContent>
      )}
    </Tooltip>
  );
}
