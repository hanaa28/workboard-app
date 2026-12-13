"use client";

import { Input } from "@/components/ui/input";

type Props = {
  id?: string;
  hours: number;
  minutes: number;
  onHoursChange: (value: number) => void;
  onMinutesChange: (value: number) => void;
  invalid?: boolean;
};

const toNumber = (text: string) => (text === "" ? Number.NaN : Number(text));
const display = (value: number) => (Number.isNaN(value) ? "" : value);

/** Duration as separate hours and minutes fields (stored in Excel as a time value). */
export function DurationInput({ id, hours, minutes, onHoursChange, onMinutesChange, invalid }: Props) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={24}
          value={display(hours)}
          onChange={(e) => onHoursChange(toNumber(e.target.value))}
          aria-invalid={invalid || undefined}
          aria-label="Hours"
          className="h-9 pr-12"
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
          hrs
        </span>
      </div>
      <div className="relative flex-1">
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={59}
          step={5}
          value={display(minutes)}
          onChange={(e) => onMinutesChange(toNumber(e.target.value))}
          aria-invalid={invalid || undefined}
          aria-label="Minutes"
          className="h-9 pr-12"
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
          min
        </span>
      </div>
    </div>
  );
}
