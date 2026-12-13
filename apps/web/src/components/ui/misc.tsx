import * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as SliderPrimitive from '@radix-ui/react-slider';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { cva, type VariantProps } from 'class-variance-authority';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

export const Switch = React.forwardRef<HTMLButtonElement, React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>>(
  ({ className, ...props }, ref) => (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        'inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent bg-input transition-colors data-[state=checked]:bg-primary',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block h-5 w-5 rounded-full bg-background shadow transition-transform data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  ),
);
Switch.displayName = 'Switch';

export const Slider = React.forwardRef<HTMLSpanElement, React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & { thumbLabel?: string }>(
  ({ className, thumbLabel, ...props }, ref) => (
    <SliderPrimitive.Root ref={ref} className={cn('relative flex h-5 w-full touch-none select-none items-center', className)} {...props}>
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-label={thumbLabel} className="block h-4 w-4 rounded-full border-2 border-primary bg-background" />
    </SliderPrimitive.Root>
  ),
);
Slider.displayName = 'Slider';

export const RadioGroup = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>>(
  ({ className, ...props }, ref) => <RadioGroupPrimitive.Root ref={ref} className={cn('grid gap-2', className)} {...props} />,
);
RadioGroup.displayName = 'RadioGroup';

export const RadioCard = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item> & { title: string; description?: string }
>(({ className, title, description, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    className={cn(
      'flex w-full flex-col items-start rounded-md border p-3 text-left transition-colors hover:bg-muted data-[state=checked]:border-primary data-[state=checked]:bg-primary/10',
      className,
    )}
    {...props}
  >
    <span className="text-sm font-semibold">{title}</span>
    {description && <span className="mt-0.5 text-xs text-muted-foreground">{description}</span>}
  </RadioGroupPrimitive.Item>
));
RadioCard.displayName = 'RadioCard';

const badgeVariants = cva('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold', {
  variants: {
    variant: {
      default: 'bg-muted text-foreground',
      success: 'bg-up/15 text-up',
      danger: 'bg-down/15 text-down',
      warning: 'bg-warning/15 text-warning',
      info: 'bg-accent/15 text-accent',
    },
  },
  defaultVariants: { variant: 'default' },
});
export const Badge = ({ className, variant, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) => (
  <span className={cn(badgeVariants({ variant }), className)} {...p} />
);

export const Skeleton = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div aria-hidden className={cn('animate-pulse rounded-md bg-muted', className)} {...p} />
);

const alertIcons = { info: Info, warning: AlertTriangle, danger: XCircle, success: CheckCircle2 };
const alertStyles = {
  info: 'border-accent/40 bg-accent/10',
  warning: 'border-warning/40 bg-warning/10',
  danger: 'border-destructive/40 bg-destructive/10',
  success: 'border-up/40 bg-up/10',
};
const alertIconColor = { info: 'text-accent', warning: 'text-warning', danger: 'text-destructive', success: 'text-up' };

export function Alert({
  variant = 'info',
  title,
  children,
  className,
  role,
}: {
  variant?: keyof typeof alertIcons;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  role?: string;
}) {
  const Icon = alertIcons[variant];
  return (
    <div role={role ?? (variant === 'danger' ? 'alert' : 'status')} className={cn('flex gap-3 rounded-md border p-3 text-sm', alertStyles[variant], className)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', alertIconColor[variant])} aria-hidden />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-foreground/90">{children}</div>}
      </div>
    </div>
  );
}
