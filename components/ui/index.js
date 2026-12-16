import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Komponen dasar gaya shadcn/ui (ditulis langsung, tanpa CLI)
export const cn = (...a) => twMerge(clsx(a));

const btn = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/90',
  accent: 'bg-accent text-white hover:bg-accent/90',
  outline: 'border border-border bg-transparent hover:bg-muted',
  ghost: 'hover:bg-muted',
  destructive: 'bg-destructive/15 text-destructive hover:bg-destructive/25',
};
const size = { default: 'h-9 px-4', sm: 'h-8 px-3 text-xs', lg: 'h-11 px-6 text-base', icon: 'h-8 w-8' };

export function Button({ variant = 'default', size: s = 'default', className, asChild, ...p }) {
  const cls = cn('inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:size-4 [&_svg]:shrink-0', btn[variant], size[s], className);
  if (asChild === 'a') return <a className={cls} {...p} />;
  return <button className={cls} {...p} />;
}

export function Input({ className, ...p }) {
  return <input className={cn('flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent', className)} {...p} />;
}

export function Textarea({ className, ...p }) {
  return <textarea className={cn('flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent', className)} {...p} />;
}

export function Label({ className, ...p }) {
  return <label className={cn('text-xs font-medium text-muted-foreground', className)} {...p} />;
}

export function Card({ className, ...p }) {
  return <div className={cn('rounded-lg border border-border bg-card', className)} {...p} />;
}
export const CardHeader = ({ className, ...p }) => <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...p} />;
export const CardTitle = ({ className, ...p }) => <h3 className={cn('text-base font-semibold leading-none', className)} {...p} />;
export const CardDescription = ({ className, ...p }) => <p className={cn('text-sm text-muted-foreground', className)} {...p} />;
export const CardContent = ({ className, ...p }) => <div className={cn('p-5 pt-0', className)} {...p} />;

export function Badge({ className, tone = 'muted', ...p }) {
  const t = { muted: 'bg-muted text-muted-foreground', success: 'bg-success/15 text-success', accent: 'bg-accent/15 text-accent', warn: 'bg-yellow-500/15 text-yellow-400' };
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', t[tone], className)} {...p} />;
}

export const Separator = ({ className }) => <div className={cn('h-px w-full bg-border', className)} />;
