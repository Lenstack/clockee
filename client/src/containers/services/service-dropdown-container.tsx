/**
 * Service Dropdown Container
 * 
 * Phase 3: Migrated from old/src/containers/services/service-dropdown.tsx
 * Wraps service dropdown with data loading and form handling
 * 
 * TODO: Replace mock data with real API calls
 */

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SheetClose } from '@/components/ui/sheet';
import { CalendarSync, Hand, Plus, Repeat } from 'lucide-react';
import { useState } from 'react';
import { CustomSheet } from '@/components/business/custom-sheet';
import { useServices } from '@/hooks/use-dashboard-stats';

type ServiceType = 'one-time' | 'recurring' | 'subscription' | null;

/**
 * Service dropdown container component
 * 
 * Provides service creation dropdown with sheet modal
 */
export function ServiceDropdownContainer() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ServiceType>(null);
  const { services, isLoading } = useServices();

  const config = {
    'one-time': {
      title: 'Create One-time Service',
      description: 'A service performed once for a specific task or need.',
      form: (
        <div className="space-y-4">
          {/* TODO: Create actual service form */}
          <p className="text-sm text-muted-foreground">
            Service form placeholder - {services.length} services loaded
          </p>
          <div className="text-xs text-muted-foreground">
            {isLoading ? 'Loading...' : 'Ready to create service'}
          </div>
        </div>
      ),
    },
    recurring: {
      title: 'Create Recurring Service',
      description: 'A service that repeats periodically based on a schedule.',
      form: (
        <div className="space-y-4">
          {/* TODO: Create actual recurring service form */}
          <p className="text-sm text-muted-foreground">
            Recurring service form placeholder
          </p>
          <div className="text-xs text-muted-foreground">
            {isLoading ? 'Loading...' : 'Ready to create service'}
          </div>
        </div>
      ),
    },
    subscription: {
      title: 'Create Subscription Service',
      description: 'An ongoing service with a subscription-based model.',
      form: (
        <div className="space-y-4">
          {/* TODO: Create actual subscription service form */}
          <p className="text-sm text-muted-foreground">
            Subscription service form placeholder
          </p>
          <div className="text-xs text-muted-foreground">
            {isLoading ? 'Loading...' : 'Ready to create service'}
          </div>
        </div>
      ),
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: ServiceType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Create Service
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect('one-time')}>
              <Hand className="h-4 w-4 mr-2" />
              One-time
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect('recurring')}>
              <Repeat className="h-4 w-4 mr-2" />
              Recurring
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect('subscription')}>
              <CalendarSync className="h-4 w-4 mr-2" />
              Subscription
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
        </DropdownMenuContent>
      </DropdownMenu>
      <CustomSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={currentConfig?.title ?? ''}
        description={currentConfig?.description ?? ''}
        footer={
          <SheetClose asChild>
            <Button variant="outline">Close</Button>
          </SheetClose>
        }
      >
        {currentConfig && currentConfig.form}
      </CustomSheet>
    </>
  );
}
