import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/cn';

export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>>(
  ({ className, ...props }, ref) => (
    <TabsPrimitive.List ref={ref} className={cn('inline-flex items-center gap-1 rounded-md bg-muted p-1', className)} {...props} />
  ),
);
TabsList.displayName = 'TabsList';

type TriggerProps = React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & {
  /** Id of a shared panel (role="tabpanel") when the tabs filter one view instead of using TabsContent. */
  controls?: string;
};

export const TabsTrigger = React.forwardRef<HTMLButtonElement, TriggerProps>(
  ({ className, controls, ...props }, ref) => (
    <TabsPrimitive.Trigger
      ref={ref}

      className={cn(
        'inline-flex items-center justify-center rounded px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm',
        className,
      )}
      {...props}
      {...(controls ? { 'aria-controls': controls } : {})}
    />
  ),
);
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>>(
  ({ className, ...props }, ref) => <TabsPrimitive.Content ref={ref} className={cn('mt-4', className)} {...props} />,
);
TabsContent.displayName = 'TabsContent';

/** Panel shared by several tabs (pair with `controls` on each TabsTrigger). */
export function TabPanel({ id, label, className, children }: { id: string; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div id={id} role="tabpanel" aria-label={label} className={className}>
      {children}
    </div>
  );
}
