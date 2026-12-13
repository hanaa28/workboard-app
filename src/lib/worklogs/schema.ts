import { z } from "zod";

/** A single work log entry as used throughout the app. */
export type WorkLog = {
  /** Unique, auto-generated value of the workbook's `ID` column. */
  id: number;
  description: string;
  /** Calendar date in ISO format (`yyyy-mm-dd`). */
  date: string;
  /** Time spent, in whole minutes. */
  durationMinutes: number;
};

export const MAX_DESCRIPTION_LENGTH = 500;
export const MAX_DURATION_MINUTES = 24 * 60;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/** Payload accepted by the create/update Server Actions. Validated on both client and server. */
export const workLogInputSchema = z.object({
  description: z
    .string({ error: "Description is required" })
    .trim()
    .min(1, { error: "Description is required" })
    .max(MAX_DESCRIPTION_LENGTH, {
      error: `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`,
    }),
  date: z
    .string({ error: "Date is required" })
    .regex(ISO_DATE, { error: "Date is required" })
    .refine(isRealDate, { error: "Enter a valid date" }),
  durationMinutes: z
    .number({ error: "Duration is required" })
    .int({ error: "Duration must be in whole minutes" })
    .min(1, { error: "Duration must be greater than 0" })
    .max(MAX_DURATION_MINUTES, { error: "Duration cannot exceed 24 hours" }),
});

export type WorkLogInput = z.infer<typeof workLogInputSchema>;

/** Shape of the form (hours and minutes entered separately). */
export const workLogFormSchema = z
  .object({
    description: workLogInputSchema.shape.description,
    date: workLogInputSchema.shape.date,
    hours: z
      .number({ error: "Enter hours" })
      .int({ error: "Whole hours only" })
      .min(0, { error: "Hours cannot be negative" })
      .max(24, { error: "At most 24 hours" }),
    minutes: z
      .number({ error: "Enter minutes" })
      .int({ error: "Whole minutes only" })
      .min(0, { error: "Minutes cannot be negative" })
      .max(59, { error: "At most 59 minutes" }),
  })
  .superRefine((value, ctx) => {
    const total = value.hours * 60 + value.minutes;
    if (total <= 0) {
      ctx.addIssue({ code: "custom", path: ["hours"], message: "Duration is required" });
    } else if (total > MAX_DURATION_MINUTES) {
      ctx.addIssue({ code: "custom", path: ["hours"], message: "Duration cannot exceed 24 hours" });
    }
  });

export type WorkLogFormValues = z.infer<typeof workLogFormSchema>;

export function formValuesToInput(values: WorkLogFormValues): WorkLogInput {
  return {
    description: values.description.trim(),
    date: values.date,
    durationMinutes: values.hours * 60 + values.minutes,
  };
}

export function workLogToFormValues(log: WorkLog): WorkLogFormValues {
  return {
    description: log.description,
    date: log.date,
    hours: Math.floor(log.durationMinutes / 60),
    minutes: log.durationMinutes % 60,
  };
}

/** Result type returned by Server Actions so the UI can show friendly messages. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Partial<Record<keyof WorkLogInput, string>> };
