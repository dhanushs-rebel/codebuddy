import { createContext, useCallback, useContext, useMemo, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

/* ---------------- Toast ---------------- */
type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: ToastKind; message: string }
interface ToastContextValue { toast: (message: string, kind?: ToastKind) => void }
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4800);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="animate-floatIn flex items-start gap-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-[var(--paper-sheet)] shadow-sheet px-4 py-3 text-sm">
            {t.kind === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5 text-pencil-green shrink-0" /> :
             t.kind === 'error' ? <AlertCircle className="w-4 h-4 mt-0.5 text-pencil-red shrink-0" /> :
             <Info className="w-4 h-4 mt-0.5 text-pencil-blue shrink-0" />}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button onClick={() => setItems((p) => p.filter((x) => x.id !== t.id))} className="text-ink-faint hover:text-ink" aria-label="Dismiss"><X className="w-4 h-4" /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

/* ---------------- Paper primitives ---------------- */
export function Sheet({ children, className = '', pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <section className={`notebook-sheet ${pad ? 'notebook-sheet-pad' : ''} p-5 sm:p-6 ${className}`}>{children}</section>;
}

export function StickyNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <aside className={`sticky-note p-4 font-hand text-xl leading-snug ${className}`}>{children}</aside>;
}

export function SketchDivider({ className = '' }: { className?: string }) {
  return <div className={`sketch-divider my-5 ${className}`} aria-hidden="true" />;
}

export function SectionTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
      <div>
        <h2 className="font-hand text-3xl sm:text-4xl leading-none text-ink dark:text-night-ink">{title}</h2>
        {subtitle && <p className="text-sm text-ink-soft dark:text-night-ink/65 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Button({ variant = 'primary', className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' | 'danger' | 'soft' }) {
  const variants = {
    primary: 'bg-pencil-blue text-white hover:bg-[#315d92] border border-pencil-blue shadow-sm',
    ghost: 'text-ink-soft dark:text-night-ink/80 hover:bg-black/5 dark:hover:bg-white/5',
    outline: 'border border-ink/25 dark:border-night-ink/25 text-ink dark:text-night-ink hover:bg-black/5 dark:hover:bg-white/5',
    danger: 'border border-pencil-red/40 text-pencil-red hover:bg-pencil-red/10',
    soft: 'bg-pencil-yellow/50 dark:bg-pencil-yellow/15 text-ink dark:text-night-ink border border-pencil-yellow/70 dark:border-pencil-yellow/25 hover:bg-pencil-yellow/70',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-bold uppercase tracking-wider text-ink-soft dark:text-night-ink/70 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-faint dark:text-night-ink/50 mt-1">{hint}</span>}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`paper-input w-full text-sm ${props.className ?? ''}`} />;
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`paper-input w-full text-sm bg-transparent ${props.className ?? ''}`}
    >
      {props.children}
    </select>
  );
}

export function Badge({ children, color = 'blue', className = '' }: { children: ReactNode; color?: 'blue' | 'purple' | 'green' | 'yellow' | 'red' | 'neutral'; className?: string }) {
  const palette = {
    blue: 'bg-pencil-blue/10 text-pencil-blue dark:bg-pencil-blue/20 dark:text-[#a8caf5]',
    purple: 'bg-pencil-purple/10 text-pencil-purple dark:bg-pencil-purple/20 dark:text-[#c7b6f5]',
    green: 'bg-pencil-green/12 text-pencil-green dark:bg-pencil-green/20 dark:text-[#9bd7b7]',
    yellow: 'bg-pencil-yellow/45 text-[#6b581b] dark:bg-pencil-yellow/20 dark:text-[#f2df9a]',
    red: 'bg-pencil-red/12 text-pencil-red dark:bg-pencil-red/20 dark:text-[#f0a29c]',
    neutral: 'bg-black/5 text-ink-soft dark:bg-white/10 dark:text-night-ink/75',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${palette[color]} ${className}`}>{children}</span>;
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div
        className={`animate-floatIn notebook-sheet w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-2xl notebook-sheet-pad p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h3 className="font-hand text-3xl leading-none">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        <SketchDivider className="my-3" />
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4 border-2 border-dashed border-ink/15 dark:border-night-ink/15 rounded-2xl">
      <div className="text-pencil-blue/70 mb-3">{icon}</div>
      <p className="font-hand text-2xl">{title}</p>
      <p className="text-sm text-ink-soft dark:text-night-ink/65 mt-1 max-w-sm">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-sm text-ink-soft dark:text-night-ink/70">
      <span className="w-5 h-5 rounded-full border-2 border-pencil-blue border-t-transparent animate-spin" />
      {label}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-pencil-red/30 bg-pencil-red/10 px-4 py-3 text-sm text-pencil-red dark:text-[#f0a29c]">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
