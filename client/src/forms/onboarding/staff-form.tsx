import { Button } from "@/components/ui/button";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  FieldDescription,
  FieldContent,
} from "@/components/ui/field";
import { useState } from "react";

interface StaffFormProps {
  onSuccess: () => void;
}

export function StaffForm({ onSuccess }: StaffFormProps) {
  const [value, setValue] = useState("");

  const staffNames = value
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return (
    <div>
      <FieldSet>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="staff">
              Who works at your clinic?
            </FieldLabel>
            <FieldDescription>
              Type one name per line — include their role if you'd like. You can
              invite them to create accounts later.
            </FieldDescription>
            <FieldContent>
              <Textarea
                id="staff"
                placeholder={
                  "Dr. Sarah Johnson — Dentist\nDr. Mike Chen — Orthodontist\nLisa Park — Hygienist\nJohn Doe — Receptionist"
                }
                value={value}
                onChange={(e) => setValue(e.target.value)}
                rows={4}
                className="resize-none"
              />
            </FieldContent>
            {staffNames.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {staffNames.length} team member{staffNames.length > 1 ? "s" : ""}{" "}
                added
              </p>
            )}
          </Field>

          <Field>
            <Button
              type="button"
              className="w-full"
              onClick={onSuccess}
            >
              {staffNames.length > 0
                ? `Continue with ${staffNames.length} member${staffNames.length > 1 ? "s" : ""}`
                : "Skip for now"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </div>
  );
}
