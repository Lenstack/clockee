/**
 * CustomSheet Component Examples
 *
 * Usage examples for the enhanced CustomSheet component.
 */

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CustomSheet } from "@/components/business/custom-sheet";
import { useState } from "react";

// ============================================================================
// Example 1: Basic Usage
// ============================================================================

function BasicExample() {
  return (
    <CustomSheet
      trigger={<Button>Open Settings</Button>}
      title="Settings"
      description="Manage your account settings"
    >
      <div className="space-y-4">
        <p>Your settings content goes here...</p>
      </div>
    </CustomSheet>
  );
}

// ============================================================================
// Example 2: Create Service Sheet (with Footer)
// ============================================================================

function CreateServiceExample() {
  return (
    <CustomSheet
      trigger={<Button>Create Service</Button>}
      title="Create Service"
      description="Add a new service to your offerings"
      size="lg"
      footer={
        <div className="flex gap-2">
          <Button variant="outline">Cancel</Button>
          <Button>Save Service</Button>
        </div>
      }
    >
      <form className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="service-name">Service Name</Label>
          <Input id="service-name" placeholder="e.g., Consultation" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="service-price">Price</Label>
          <Input id="service-price" type="number" placeholder="0.00" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="service-duration">Duration (minutes)</Label>
          <Input id="service-duration" type="number" placeholder="60" />
        </div>
      </form>
    </CustomSheet>
  );
}

// ============================================================================
// Example 3: Event Details (Large Sheet)
// ============================================================================

function EventDetailsExample() {
  return (
    <CustomSheet
      trigger={<Button>View Event</Button>}
      title="Event Details"
      description="Meeting with John Doe"
      size="xl"
      side="right"
    >
      <CustomSheet.Section title="Event Information" gap="md">
        <div className="space-y-2">
          <div>
            <p className="text-xs text-muted-foreground">Date</p>
            <p className="text-sm font-medium">April 15, 2026</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Time</p>
            <p className="text-sm font-medium">2:00 PM - 3:00 PM</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Location</p>
            <p className="text-sm font-medium">Conference Room A</p>
          </div>
        </div>
      </CustomSheet.Section>

      <CustomSheet.Section title="Attendees" className="mt-4">
        <div className="flex -space-x-2">
          {/* Avatar components would go here */}
          <div className="h-8 w-8 rounded-full bg-primary/20" />
          <div className="h-8 w-8 rounded-full bg-primary/40" />
          <div className="h-8 w-8 rounded-full bg-primary/60" />
        </div>
      </CustomSheet.Section>
    </CustomSheet>
  );
}

// ============================================================================
// Example 4: Invite Member (with Custom Header)
// ============================================================================

function InviteMemberExample() {
  return (
    <CustomSheet
      title="Invite Team Member"
      description="Add someone to your organization"
      trigger={<Button>Invite Member</Button>}
      customHeader={
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
            👥
          </div>
          <div>
            <h2 className="text-lg font-semibold">Invite Team Member</h2>
            <p className="text-sm text-muted-foreground">
              Add someone to your organization
            </p>
          </div>
        </div>
      }
      size="md"
      footer={
        <CustomSheet.Actions align="spread">
          <Button variant="ghost">Skip for now</Button>
          <Button>Send Invitation</Button>
        </CustomSheet.Actions>
      }
    >
      <form className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email Address</Label>
          <Input id="email" type="email" placeholder="colleague@example.com" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          <select
            id="role"
            className="w-full rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="member">Member</option>
            <option value="admin">Admin</option>
            <option value="owner">Owner</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label>Permissions</Label>
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="rounded" />
              <span className="text-sm">Can manage members</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="rounded" />
              <span className="text-sm">Can manage billing</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="rounded" />
              <span className="text-sm">Can manage settings</span>
            </label>
          </div>
        </div>
      </form>
    </CustomSheet>
  );
}

// ============================================================================
// Example 5: Controlled Sheet
// ============================================================================

function ControlledExample() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="space-y-2">
      <Button onClick={() => setIsOpen(true)}>Open Controlled Sheet</Button>

      <CustomSheet
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Controlled Sheet"
        description="This sheet is controlled by external state"
        footer={<Button onClick={() => setIsOpen(false)}>Close Sheet</Button>}
      >
        <div className="space-y-4">
          <p>
            The sheet open state is controlled by the parent component using the
            `open` and `onOpenChange` props.
          </p>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Close from inside
          </Button>
        </div>
      </CustomSheet>
    </div>
  );
}

// ============================================================================
// Example 6: Loading State
// ============================================================================

function LoadingExample() {
  return (
    <CustomSheet
      trigger={<Button>Load Data</Button>}
      title="Loading Data"
      description="Fetching information..."
      isLoading={true}
    >
      <div>This content won't be visible while loading...</div>
    </CustomSheet>
  );
}

// ============================================================================
// Example 7: Different Sizes
// ============================================================================

function SizeVariantsExample() {
  return (
    <div className="flex flex-wrap gap-2">
      <CustomSheet
        trigger={<Button size="sm">XS</Button>}
        title="Extra Small"
        size="xs"
      >
        <p>Compact sheet for simple content</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">SM</Button>}
        title="Small"
        size="sm"
      >
        <p>Small sheet for forms</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">MD</Button>}
        title="Medium (Default)"
        size="md"
      >
        <p>Medium sheet for most use cases</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">LG</Button>}
        title="Large"
        size="lg"
      >
        <p>Large sheet for complex content</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">XL</Button>}
        title="Extra Large"
        size="xl"
      >
        <p>Extra large sheet for detailed views</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">Full</Button>}
        title="Full Width"
        size="full"
      >
        <p>Full width sheet for maximum content</p>
      </CustomSheet>
    </div>
  );
}

// ============================================================================
// Example 8: Different Sides
// ============================================================================

function SideVariantsExample() {
  return (
    <div className="flex flex-wrap gap-2">
      <CustomSheet
        trigger={<Button size="sm">Right</Button>}
        title="From Right"
        side="right"
      >
        <p>Slides from the right (default)</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">Left</Button>}
        title="From Left"
        side="left"
      >
        <p>Slides from the left</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">Top</Button>}
        title="From Top"
        side="top"
      >
        <p>Slides from the top</p>
      </CustomSheet>

      <CustomSheet
        trigger={<Button size="sm">Bottom</Button>}
        title="From Bottom"
        side="bottom"
      >
        <p>Slides from the bottom</p>
      </CustomSheet>
    </div>
  );
}

// ============================================================================
// Example 9: Using Sub-components
// ============================================================================

function SubComponentsExample() {
  return (
    <CustomSheet
      trigger={
        <CustomSheet.Trigger>
          <Button>Open with Custom Trigger</Button>
        </CustomSheet.Trigger>
      }
      title="Sheet with Sub-components"
      footer={
        <CustomSheet.Actions align="end">
          <CustomSheet.Close>
            <Button variant="outline">Cancel</Button>
          </CustomSheet.Close>
          <Button>Save Changes</Button>
        </CustomSheet.Actions>
      }
    >
      <CustomSheet.Section title="Section 1" gap="md">
        <p>First section content</p>
      </CustomSheet.Section>

      <CustomSheet.Section title="Section 2" className="mt-4">
        <p>Second section content</p>
      </CustomSheet.Section>
    </CustomSheet>
  );
}

// ============================================================================
// Example 10: Prevent Close
// ============================================================================

function PreventCloseExample() {
  return (
    <CustomSheet
      trigger={<Button>Important Form</Button>}
      title="Required Information"
      description="Please fill out all fields"
      closeOnEscape={false}
      closeOnOverlayClick={false}
      preventOutsideInteraction={true}
      footer={
        <div className="flex gap-2">
          <Button variant="outline">Cancel</Button>
          <Button>Submit</Button>
        </div>
      }
    >
      <form className="space-y-4">
        <div className="space-y-2">
          <Label>Required Field *</Label>
          <Input placeholder="This field is required" />
        </div>
        <p className="text-xs text-muted-foreground">
          You cannot close this sheet until you complete the form. Escape key
          and overlay click are disabled.
        </p>
      </form>
    </CustomSheet>
  );
}

// ============================================================================
// Props Reference
// ============================================================================

/**
 * CustomSheet Props Reference:
 *
 * Required:
 * - `title: string` - Sheet title (required)
 *
 * Content:
 * - `trigger?: ReactNode` - Element to open sheet
 * - `description?: string` - Subtitle/description
 * - `children: ReactNode` - Sheet content
 * - `footer?: ReactNode` - Footer content (actions)
 * - `customHeader?: ReactNode` - Custom header (replaces title/description)
 *
 * Configuration:
 * - `side?: SheetSide` - Slide direction: 'top' | 'bottom' | 'left' | 'right' (default: 'right')
 * - `size?: SheetSize` - Size variant: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full' (default: 'md')
 * - `showCloseButton?: boolean` - Show X button (default: true)
 * - `closeOnEscape?: boolean` - Close on Esc key (default: true)
 * - `closeOnOverlayClick?: boolean` - Close on backdrop click (default: true)
 * - `preventOutsideInteraction?: boolean` - Modal mode (default: false)
 *
 * State:
 * - `open?: boolean` - Controlled open state
 * - `onOpenChange?: (open: boolean) => void` - Open state change handler
 * - `isLoading?: boolean` - Show loading spinner
 * - `disabled?: boolean` - Disable trigger
 *
 * Styling:
 * - `contentClassName?: string` - Custom className for content
 * - `className?: string` - Custom className for component
 */

export {
  BasicExample,
  CreateServiceExample,
  EventDetailsExample,
  InviteMemberExample,
  ControlledExample,
  LoadingExample,
  SizeVariantsExample,
  SideVariantsExample,
  SubComponentsExample,
  PreventCloseExample,
};
