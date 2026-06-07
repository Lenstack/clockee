import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldDescription,
  FieldContent,
} from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Badge } from "@/components/ui/badge";
import { ClockIcon } from "lucide-react";

const DAYS = [
  { key: "monday", label: "Mon" },
  { key: "tuesday", label: "Tue" },
  { key: "wednesday", label: "Wed" },
  { key: "thursday", label: "Thu" },
  { key: "friday", label: "Fri" },
  { key: "saturday", label: "Sat" },
  { key: "sunday", label: "Sun" },
];

const HOURS = Array.from({ length: 24 }, (_, i) => {
  const h = i.toString().padStart(2, "0");
  return `${h}:00`;
});

interface ScheduleFormProps {
  onSuccess: () => void;
}

export function ScheduleForm({ onSuccess }: ScheduleFormProps) {
  const [selectedDays, setSelectedDays] = useState<Set<string>>(
    new Set(["monday", "tuesday", "wednesday", "thursday", "friday"]),
  );
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");

  function toggleDay(key: string) {
    setSelectedDays((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  const dayList = Array.from(DAYS);

  return (
    <div>
      <FieldSet>
        <FieldGroup>
          <Field>
            <FieldLabel>Which days are you open?</FieldLabel>
            <FieldDescription>
              Click the days your clinic operates.
            </FieldDescription>
            <FieldContent>
              <div className="flex flex-wrap gap-1.5">
                {dayList.map((day) => {
                  const isSelected = selectedDays.has(day.key);
                  return (
                    <Badge
                      key={day.key}
                      variant={isSelected ? "default" : "outline"}
                      className="cursor-pointer px-3 py-1.5 text-xs"
                      onClick={() => toggleDay(day.key)}
                    >
                      {day.label}
                    </Badge>
                  );
                })}
              </div>
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel>Default hours</FieldLabel>
            <FieldDescription>
              Same hours apply to all selected days.
            </FieldDescription>
            <FieldContent>
              <div className="flex items-center gap-2">
                <ClockIcon className="size-4 text-muted-foreground shrink-0" />
                <NativeSelect
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-24"
                >
                  {HOURS.map((t) => (
                    <NativeSelectOption key={t} value={t}>
                      {t}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <span className="text-xs text-muted-foreground">to</span>
                <NativeSelect
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-24"
                >
                  {HOURS.map((t) => (
                    <NativeSelectOption key={t} value={t}>
                      {t}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </FieldContent>
          </Field>

          {selectedDays.size > 0 && (
            <p className="text-xs text-muted-foreground">
              Open {selectedDays.size} day{selectedDays.size > 1 ? "s" : ""} ·{" "}
              {startTime} – {endTime}
            </p>
          )}

          <Field>
            <Button
              type="button"
              className="w-full"
              onClick={onSuccess}
            >
              Continue
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </div>
  );
}
