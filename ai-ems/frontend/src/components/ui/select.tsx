import * as React from 'react';
import { cn } from '@/lib/utils';

type SelectProps = {
  value?: string;
  onValueChange?: (value: string) => void;
  children?: React.ReactNode;
  className?: string;
  options?: Array<{ label: string; value: string }>;
} & React.SelectHTMLAttributes<HTMLSelectElement>;

function extractItems(children: React.ReactNode): Array<{ value: string; label: React.ReactNode }> {
  const items: Array<{ value: string; label: React.ReactNode }> = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;

    if (child.type === SelectItem) {
      items.push({ value: child.props.value, label: child.props.children });
      return;
    }

    if (child.props.children) {
      items.push(...extractItems(child.props.children));
    }
  });

  return items;
}

export function Select({ className, options, children, value, onValueChange, ...props }: SelectProps) {
  const items = options?.map((option) => ({ value: option.value, label: option.label })) || extractItems(children);

  return (
    <select
      className={cn(
        'h-11 w-full rounded-lg border border-[var(--border)] bg-white px-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--secondary)] focus:ring-2 focus:ring-[rgba(200,162,79,0.18)]',
        className
      )}
      value={value}
      onChange={(event) => {
        onValueChange?.(event.target.value);
        props.onChange?.(event);
      }}
      {...props}
    >
      {items.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );
}

export function SelectTrigger({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

export function SelectValue() {
  return null;
}

export function SelectContent({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

export function SelectItem({ children }: { value: string; children: React.ReactNode }) {
  return <>{children}</>;
}
