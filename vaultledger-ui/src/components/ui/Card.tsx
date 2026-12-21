import { cn } from '@/lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'bordered' | 'elevated';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function Card({ className, variant = 'default', padding = 'md', children, ...props }: CardProps) {
  const variants = {
    default: 'bg-white border border-gray-200',
    bordered: 'bg-white border border-gray-300',
    elevated: 'bg-white shadow-lg border-none',
  };

  const paddings = {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
  };

  const restProps = props as Omit<CardProps, 'className'>;

  return (
    <div
      className={cn(
        'rounded-xl',
        variants[variant],
        paddings[padding],
        className
      )}
      {...restProps}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const restProps = props as Omit<React.HTMLAttributes<HTMLDivElement>, 'className'>;
  return (
    <div className={cn('flex items-center justify-between mb-4', className)} {...restProps}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  const restProps = props as Omit<React.HTMLAttributes<HTMLHeadingElement>, 'className'>;
  return (
    <h3 className={cn('text-lg font-semibold text-gray-900', className)} {...restProps}>
      {children}
    </h3>
  );
}

export function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  const restProps = props as Omit<React.HTMLAttributes<HTMLParagraphElement>, 'className'>;
  return (
    <p className={cn('text-sm text-gray-500 mt-0.5', className)} {...restProps}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const restProps = props as Omit<React.HTMLAttributes<HTMLDivElement>, 'className'>;
  return (
    <div className={cn('', className)} {...restProps}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const restProps = props as Omit<React.HTMLAttributes<HTMLDivElement>, 'className'>;
  return (
    <div className={cn('flex items-center mt-4 pt-4 border-t border-gray-100', className)} {...restProps}>
      {children}
    </div>
  );
}