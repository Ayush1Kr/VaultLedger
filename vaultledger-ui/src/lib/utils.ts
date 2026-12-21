export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export function getStatusColor(status: string): string {
  const s = status.toLowerCase();
  if (s === 'active' || s === 'verified') return 'success';
  if (s === 'frozen' || s === 'rejected' || s === 'closed') return 'danger';
  if (s === 'pending' || s === 'dormant') return 'warning';
  return 'default';
}

export function getActionColor(action: string): string {
  const a = action.toLowerCase();
  if (a.includes('block') || a.includes('freeze')) return 'danger';
  if (a.includes('hold') || a.includes('review')) return 'warning';
  if (a.includes('challenge')) return 'warning';
  if (a === 'allow') return 'success';
  return 'default';
}

export function generateIdempotencyKey(): string {
  return `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}