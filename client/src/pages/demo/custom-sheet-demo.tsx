/**
 * Component Showcase - CustomSheet
 * 
 * Demo page showing CustomSheet component usage.
 * Delete this file after testing.
 */

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSheet } from '@/components/business/custom-sheet';

/**
 * CustomSheet Component Demo
 * 
 * This page demonstrates various CustomSheet configurations.
 * Remove this page after testing is complete.
 */
export default function CustomSheetDemo() {
  return (
    <div className="container mx-auto p-8">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">CustomSheet Component</h1>
        <p className="text-muted-foreground">
          Enhanced slide-out panel component with size variants, custom configurations, and sub-components.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Basic Usage */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-2 text-lg font-semibold">Basic Sheet</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Simple sheet with title and description
          </p>
          <CustomSheet
            trigger={<Button>Open Sheet</Button>}
            title="Basic Sheet"
            description="This is a basic sheet example"
          >
            <div className="space-y-4">
              <p>Sheet content goes here...</p>
              <p className="text-sm text-muted-foreground">
                You can add any React components as children.
              </p>
            </div>
          </CustomSheet>
        </div>

        {/* Size Variants */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-2 text-lg font-semibold">Size Variants</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Six preset sizes: xs, sm, md, lg, xl, full
          </p>
          <div className="flex flex-wrap gap-2">
            <CustomSheet
              trigger={<Button size="sm" variant="outline">XS</Button>}
              title="Extra Small"
              size="xs"
            >
              <p>Compact: 320px</p>
            </CustomSheet>
            <CustomSheet
              trigger={<Button size="sm" variant="outline">SM</Button>}
              title="Small"
              size="sm"
            >
              <p>Small: 384px</p>
            </CustomSheet>
            <CustomSheet
              trigger={<Button size="sm" variant="outline">MD</Button>}
              title="Medium"
              size="md"
            >
              <p>Medium: 448px (default)</p>
            </CustomSheet>
            <CustomSheet
              trigger={<Button size="sm" variant="outline">LG</Button>}
              title="Large"
              size="lg"
            >
              <p>Large: 512px</p>
            </CustomSheet>
            <CustomSheet
              trigger={<Button size="sm" variant="outline">XL</Button>}
              title="Extra Large"
              size="xl"
            >
              <p>XL: 576px</p>
            </CustomSheet>
          </div>
        </div>

        {/* Form Example */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-2 text-lg font-semibold">Form with Footer</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Sheet with form and action buttons
          </p>
          <CustomSheet
            trigger={<Button>Create Service</Button>}
            title="Create Service"
            description="Add a new service"
            size="md"
            footer={
              <div className="flex gap-2">
                <Button variant="outline">Cancel</Button>
                <Button>Save Service</Button>
              </div>
            }
          >
            <form className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Service Name</Label>
                <Input id="name" placeholder="Consultation" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="price">Price</Label>
                <Input id="price" type="number" placeholder="0.00" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration (min)</Label>
                <Input id="duration" type="number" placeholder="60" />
              </div>
            </form>
          </CustomSheet>
        </div>

        {/* Side Variants */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-2 text-lg font-semibold">Side Variants</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Slide from any direction
          </p>
          <div className="flex flex-wrap gap-2">
            <CustomSheet
              trigger={<Button size="sm" variant="outline">Right</Button>}
              title="From Right"
              side="right"
            >
              <p>Slides from right (default)</p>
            </CustomSheet>
            <CustomSheet
              trigger={<Button size="sm" variant="outline">Left</Button>}
              title="From Left"
              side="left"
            >
              <p>Slides from left</p>
            </CustomSheet>
            <CustomSheet
              trigger={<Button size="sm" variant="outline">Top</Button>}
              title="From Top"
              side="top"
            >
              <p>Slides from top</p>
            </CustomSheet>
            <CustomSheet
              trigger={<Button size="sm" variant="outline">Bottom</Button>}
              title="From Bottom"
              side="bottom"
            >
              <p>Slides from bottom</p>
            </CustomSheet>
          </div>
        </div>

        {/* With Sections */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-2 text-lg font-semibold">With Sections</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Organize content with sections
          </p>
          <CustomSheet
            trigger={<Button>View Details</Button>}
            title="Event Details"
            size="lg"
          >
            <CustomSheet.Section title="Information" gap="md">
              <div className="space-y-2">
                <div>
                  <p className="text-xs text-muted-foreground">Date</p>
                  <p className="text-sm font-medium">April 15, 2026</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Time</p>
                  <p className="text-sm font-medium">2:00 PM - 3:00 PM</p>
                </div>
              </div>
            </CustomSheet.Section>

            <CustomSheet.Section title="Attendees" className="mt-4">
              <div className="flex gap-2">
                <div className="h-8 w-8 rounded-full bg-primary/20" />
                <div className="h-8 w-8 rounded-full bg-primary/40" />
                <div className="h-8 w-8 rounded-full bg-primary/60" />
              </div>
            </CustomSheet.Section>
          </CustomSheet>
        </div>

        {/* Loading State */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-2 text-lg font-semibold">Loading State</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Show loading spinner
          </p>
          <CustomSheet
            trigger={<Button>Load Data</Button>}
            title="Loading"
            description="Fetching information..."
            isLoading={true}
          >
            <p>This content is hidden while loading...</p>
          </CustomSheet>
        </div>
      </div>

      {/* Advanced Features */}
      <div className="mt-8 rounded-lg border p-6">
        <h3 className="mb-4 text-lg font-semibold">Advanced Features</h3>
        <div className="grid gap-6 md:grid-cols-2">
          {/* Custom Header */}
          <div className="space-y-4">
            <h4 className="font-medium">Custom Header</h4>
            <CustomSheet
              trigger={<Button variant="outline">Open Custom Header</Button>}
              customHeader={
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-2xl">
                    🎨
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">Custom Header</h3>
                    <p className="text-sm text-muted-foreground">
                      Fully customizable header
                    </p>
                  </div>
                </div>
              }
            >
              <p>Custom header allows complete control over the header design.</p>
            </CustomSheet>
          </div>

          {/* Prevent Close */}
          <div className="space-y-4">
            <h4 className="font-medium">Prevent Close</h4>
            <CustomSheet
              trigger={<Button variant="outline">Important Form</Button>}
              title="Required Information"
              description="Fill all fields"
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
              <form className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Required Field *</Label>
                  <Input placeholder="Required" />
                </div>
                <p className="text-xs text-muted-foreground">
                  Cannot close with Escape or overlay click.
                </p>
              </form>
            </CustomSheet>
          </div>
        </div>
      </div>

      {/* Usage Reference */}
      <div className="mt-8 rounded-lg border bg-muted p-6">
        <h3 className="mb-4 text-lg font-semibold">Quick Reference</h3>
        <div className="space-y-4 text-sm">
          <div>
            <h4 className="mb-2 font-semibold">Props:</h4>
            <code className="block rounded bg-background p-3 font-mono text-xs">
              {`{
  trigger?: ReactNode
  title: string (required)
  description?: string
  children: ReactNode
  footer?: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right' (default: 'right')
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full' (default: 'md')
  open?: boolean (controlled)
  onOpenChange?: (open: boolean) => void
  showCloseButton?: boolean (default: true)
  closeOnEscape?: boolean (default: true)
  closeOnOverlayClick?: boolean (default: true)
  preventOutsideInteraction?: boolean (default: false)
  isLoading?: boolean
  disabled?: boolean
  customHeader?: ReactNode
}`}
            </code>
          </div>
          
          <div>
            <h4 className="mb-2 font-semibold">Sub-components:</h4>
            <code className="block rounded bg-background p-3 font-mono text-xs">
              {`<CustomSheet.Trigger>
<CustomSheet.Close>
<CustomSheet.Section title="Section">
<CustomSheet.Actions align="end">`}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
