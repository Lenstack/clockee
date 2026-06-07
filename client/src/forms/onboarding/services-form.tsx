import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  FieldDescription,
  FieldContent,
} from "@/components/ui/field";
import { createService } from "@/services/scheduling.service";
import { toast } from "sonner";

interface ServicesFormProps {
  organizationId: string;
  onSuccess: () => void;
}

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export function ServicesForm({
  organizationId,
  onSuccess,
}: ServicesFormProps) {
  const [value, setValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const serviceNames = value
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  async function handleSubmit() {
    if (serviceNames.length === 0) {
      onSuccess();
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const results = await Promise.allSettled(
        serviceNames.map((name) =>
          createService({
            organization_id: organizationId,
            category_id: "",
            name,
            slug: generateSlug(name),
            description: "",
            duration: 30,
            buffer_before: 0,
            buffer_after: 0,
            price: 0,
            currency: "USD",
            is_free: true,
            deposit_required: false,
            deposit_type: "",
            deposit_amount: 0,
            max_attendees: 1,
            is_group: false,
            is_virtual: false,
            is_active: true,
            is_public: true,
            confirmation_type: "instant",
            max_advance_booking_days: 60,
            min_booking_notice_hours: 1,
            location_type: "",
            color: "#10b981",
            image_url: "",
            tags: [],
            metadata: {},
          }),
        ),
      );

      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.filter((r) => r.status === "rejected").length;

      if (succeeded > 0) {
        toast.success(
          `${succeeded} service${succeeded > 1 ? "s" : ""} created`,
        );
      }
      if (failed > 0) {
        toast.error(`${failed} service${failed > 1 ? "s" : ""} failed`);
      }

      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create services",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div>
      <FieldSet>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="services">
              What services do you offer?
            </FieldLabel>
            <FieldDescription>
              Type one service per line. Duration defaults to 30 min — you can
              adjust pricing and timing later.
            </FieldDescription>
            <FieldContent>
              <Textarea
                id="services"
                placeholder={
                  "General Checkup\nDental Cleaning\nRoot Canal\nTeeth Whitening"
                }
                value={value}
                onChange={(e) => setValue(e.target.value)}
                rows={5}
                className="resize-none"
              />
            </FieldContent>
            {serviceNames.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {serviceNames.length} service{serviceNames.length > 1 ? "s" : ""}{" "}
                will be created
              </p>
            )}
          </Field>

          {error && <FieldError>{error}</FieldError>}

          <Field>
            <Button
              type="button"
              className="w-full"
              disabled={isSaving}
              onClick={handleSubmit}
            >
              {isSaving
                ? "Creating services..."
                : serviceNames.length > 0
                  ? `Create ${serviceNames.length} service${serviceNames.length > 1 ? "s" : ""}`
                  : "Skip for now"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </div>
  );
}
