import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export function Badge({ className, variant = 'default', size = 'md', children, ...props }: BadgeProps) {
  const variants = {
    default: 'bg-gray-100 text-gray-700',
    success: 'bg-success-50 text-success-700',
    danger: 'bg-danger-50 text-danger-700',
    warning: 'bg-warning-50 text-warning-700',
    info: 'bg-primary-50 text-primary-700',
    outline: 'bg-transparent border border-gray-300 text-gray-700',
  };

  const sizes = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-sm',
    lg: 'px-3 py-1.5 text-base',
  };

  const restProps = props as Omit<BadgeProps, 'className'>;

  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full',
        variants[variant],
        sizes[size],
        className
      )}
      {...restProps}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  if (status == null) {
    return <Badge variant="outline" size="sm">Unknown</Badge>;
  }
  const statusLower = String(status).toLowerCase();

  if (statusLower === 'active' || statusLower === 'verified') {
    return <Badge variant="success" size="sm">Active</Badge>;
  }
  if (statusLower === 'frozen' || statusLower === 'rejected' || statusLower === 'closed') {
    return <Badge variant="danger" size="sm">Frozen</Badge>;
  }
  if (statusLower === 'pending' || statusLower === 'dormant') {
    return <Badge variant="warning" size="sm">Pending</Badge>;
  }
  return <Badge variant="outline" size="sm">{String(status)}</Badge>;
}

export function ActionBadge({ action }: { action: string }) {
  const actionLower = action.toLowerCase();

  if (actionLower.includes('block') || actionLower.includes('freeze')) {
    return <Badge variant="danger" size="sm">{action}</Badge>;
  }
  if (actionLower.includes('hold') || actionLower.includes('review')) {
    return <Badge variant="warning" size="sm">{action}</Badge>;
  }
  if (actionLower.includes('challenge')) {
    return <Badge variant="info" size="sm">{action}</Badge>;
  }
  if (actionLower === 'allow') {
    return <Badge variant="success" size="sm">{action}</Badge>;
  }
  return <Badge variant="outline" size="sm">{action}</Badge>;
}