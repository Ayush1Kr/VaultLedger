import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info';
  dismissible?: boolean;
  onDismiss?: () => void;
}

export function Alert({
  className,
  variant = 'default',
  dismissible = false,
  onDismiss,
  children,
  ...props
}: AlertProps) {
  const variants = {
    default: 'bg-gray-50 text-gray-900 border-gray-200',
    success: 'bg-success-50 text-success-800 border-success-200',
    danger: 'bg-danger-50 text-danger-800 border-danger-200',
    warning: 'bg-warning-50 text-warning-800 border-warning-200',
    info: 'bg-primary-50 text-primary-800 border-primary-200',
  };

  const restProps = props as Omit<AlertProps, 'className'>;

  return (
    <div
      className={cn(
        'relative flex items-start gap-3 p-4 rounded-lg border',
        variants[variant],
        className
      )}
      role="alert"
      {...restProps}
    >
      <div className="flex-1">{children}</div>
      {dismissible && (
        <button
          onClick={onDismiss || (() => {})}
          className="ml-4 p-1 rounded hover:bg-black/10 transition-colors"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}