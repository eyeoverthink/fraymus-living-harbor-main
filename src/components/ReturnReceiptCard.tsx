import { X } from 'lucide-react';
import type { ReturnResult } from '../shared/returnReceipt.ts';

// The thermal receipt the harbor prints when you come back after 30 Chronos minutes or more.
export function ReturnReceiptCard({ receipt, onClose }: { receipt: ReturnResult; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-start justify-center pt-16 sm:pt-20 px-4">
      <section
        role="dialog"
        aria-label="While you were gone"
        data-testid="return-receipt-card"
        className="pointer-events-auto w-full max-w-[340px] bg-[#fbf7ec] text-[#1b1a22] rounded-sm shadow-2xl border border-black/10 px-5 py-4 font-mono-num text-[12px] leading-relaxed"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent 0 22px, rgba(0,0,0,0.025) 22px 23px)' }}
      >
        <div className="flex justify-end -mt-1 -mr-2">
          <button
            type="button"
            aria-label="Put the receipt away"
            onClick={onClose}
            className="p-1 rounded text-black/50 hover:text-black hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {receipt.receiptLines.map((line, i) =>
          line.trim() === '' ? (
            <div key={i} className="border-t border-dashed border-black/25 my-1.5" />
          ) : (
            <p key={i} className={i < 2 ? 'text-center font-bold tracking-wide' : ''}>
              {line}
            </p>
          ),
        )}
        <div className="border-t border-dashed border-black/25 my-2" />
        <p className="text-center text-[11px] text-black/70">On the counter: {receipt.counterObject}</p>
        <div className="flex justify-center pt-3">
          <button
            type="button"
            data-testid="btn-return-receipt-keep"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#1b1a22] text-[#fbf7ec] text-xs font-semibold cursor-pointer"
          >
            Keep the receipt
          </button>
        </div>
      </section>
    </div>
  );
}
