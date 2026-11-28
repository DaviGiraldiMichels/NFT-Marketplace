import { ChevronDown } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export type SelectFieldProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          ref={ref}
          className={cn(
            'h-10 w-full appearance-none rounded-[6px] border border-[#3f2319] bg-[#1a100c] pl-3 pr-9 text-sm text-[#f5f1eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e89b55] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#f87171]',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#cfb28c]"
        />
      </div>
    );
  },
);
SelectField.displayName = 'SelectField';
