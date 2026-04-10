/**
 * Plan Comparison Component
 * 
 * Displays feature comparison table for pricing plans.
 * Used in pricing pages.
 */

import type { ReactNode } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PlanFeature {
  /** Feature name */
  name: string;
  /** Feature description (optional) */
  description?: string;
  /** Feature values per plan (true/false or specific value) */
  values: Record<string, boolean | string | ReactNode>;
  /** Highlight this row */
  highlight?: boolean;
}

export interface PlanComparisonProps {
  /** Plans to compare */
  plans: {
    id: string;
    name: string;
    price: string;
    description?: string;
  }[];
  /** Features to compare */
  features: PlanFeature[];
  /** Custom className */
  className?: string;
  /** CTA button per plan */
  ctas?: Record<string, ReactNode>;
}

export function PlanComparison({
  plans,
  features,
  className = '',
  ctas,
}: PlanComparisonProps) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[300px]">Features</TableHead>
            {plans.map((plan) => (
              <TableHead key={plan.id} className="text-center min-w-[150px]">
                <div className="space-y-2">
                  <div className="font-semibold">{plan.name}</div>
                  <div className="text-lg font-bold">{plan.price}</div>
                  {plan.description && (
                    <div className="text-xs text-muted-foreground">
                      {plan.description}
                    </div>
                  )}
                  {ctas?.[plan.id] && (
                    <div className="pt-2">{ctas?.[plan.id]}</div>
                  )}
                </div>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        
        <TableBody>
          {features.map((feature, index) => (
            <TableRow 
              key={index}
              className={cn(feature.highlight && 'bg-muted/50')}
            >
              <TableCell className="font-medium">
                <div>
                  <div>{feature.name}</div>
                  {feature.description && (
                    <div className="text-xs text-muted-foreground">
                      {feature.description}
                    </div>
                  )}
                </div>
              </TableCell>
              {plans.map((plan) => (
                <TableCell key={plan.id} className="text-center">
                  {renderFeatureValue(feature.values[plan.id])}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function renderFeatureValue(value: boolean | string | ReactNode) {
  if (typeof value === 'boolean') {
    return value ? (
      <Check className="w-5 h-5 text-green-600 inline" />
    ) : (
      <X className="w-5 h-5 text-muted-foreground/30 inline" />
    );
  }
  
  if (typeof value === 'string') {
    return <span className="text-sm">{value}</span>;
  }
  
  return value;
}

export default PlanComparison;
