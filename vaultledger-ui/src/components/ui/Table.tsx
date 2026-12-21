import { cn } from '@/lib/utils';
import { forwardRef } from 'react';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {}

export const Table = forwardRef<HTMLTableElement, TableProps>(
  ({ className, children, ...props }, ref) => {
    const restProps = props as Omit<TableProps, 'className'>;
    return (
      <div className="overflow-x-auto">
        <table
          ref={ref}
          className={cn('w-full caption-bottom text-sm', className)}
          {...restProps}
        >
          {children}
        </table>
      </div>
    );
  }
);

Table.displayName = 'Table';

export const TableHeader = forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => {
    const restProps = props as Omit<React.HTMLAttributes<HTMLTableSectionElement>, 'className'>;
    return (
      <thead ref={ref} className={cn('[&_tr]:border-b', className)} {...restProps} />
    );
  }
);

TableHeader.displayName = 'TableHeader';

export const TableBody = forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => {
    const restProps = props as Omit<React.HTMLAttributes<HTMLTableSectionElement>, 'className'>;
    return (
      <tbody ref={ref} className={cn('[&_tr:last-child]:border-0', className)} {...restProps} />
    );
  }
);

TableBody.displayName = 'TableBody';

export const TableRow = forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => {
    const restProps = props as Omit<React.HTMLAttributes<HTMLTableRowElement>, 'className'>;
    return (
      <tr
        ref={ref}
        className={cn(
          'border-b transition-colors hover:bg-gray-50 data-[state=selected]:bg-gray-50',
          className
        )}
        {...restProps}
      />
    );
  }
);

TableRow.displayName = 'TableRow';

export const TableHead = forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => {
    const restProps = props as Omit<React.ThHTMLAttributes<HTMLTableCellElement>, 'className'>;
    return (
      <th
        ref={ref}
        className={cn(
          'h-12 px-4 text-left align-middle font-medium text-gray-500 [&:has([role=checkbox])]:pr-0',
          className
        )}
        {...restProps}
      />
    );
  }
);

TableHead.displayName = 'TableHead';

export const TableCell = forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => {
    const restProps = props as Omit<React.TdHTMLAttributes<HTMLTableCellElement>, 'className'>;
    return (
      <td
        ref={ref}
        className={cn('p-4 align-middle [&:has([role=checkbox])]:pr-0', className)}
        {...restProps}
      />
    );
  }
);

TableCell.displayName = 'TableCell';

export const TableCaption = forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(
  ({ className, ...props }, ref) => {
    const restProps = props as Omit<React.HTMLAttributes<HTMLTableCaptionElement>, 'className'>;
    return (
      <caption ref={ref} className={cn('mt-4 text-sm text-gray-500', className)} {...restProps} />
    );
  }
);

TableCaption.displayName = 'TableCaption';