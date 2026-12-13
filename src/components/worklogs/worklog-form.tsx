"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { toIsoDate } from "@/lib/worklogs/format";
import {
  MAX_DESCRIPTION_LENGTH,
  formValuesToInput,
  workLogFormSchema,
  type ActionResult,
  type WorkLog,
  type WorkLogFormValues,
  type WorkLogInput,
} from "@/lib/worklogs/schema";
import { DatePicker } from "./date-picker";
import { DurationInput } from "./duration-input";

const EMPTY: WorkLogFormValues = { description: "", date: "", hours: 1, minutes: 0 };

type Props = {
  /** Existing values when editing; omitted for a new entry (date defaults to today). */
  defaultValues?: WorkLogFormValues;
  submitLabel: string;
  onSubmit: (input: WorkLogInput) => Promise<ActionResult<WorkLog>>;
  onSuccess?: (log: WorkLog) => void;
  onCancel?: () => void;
};

/** Add/edit form shared by the "Add Work Log" page and the edit dialog. */
export function WorkLogForm({ defaultValues, submitLabel, onSubmit, onSuccess, onCancel }: Props) {
  const form = useForm<WorkLogFormValues>({
    resolver: zodResolver(workLogFormSchema),
    defaultValues: defaultValues ?? EMPTY,
    mode: "onTouched",
  });
  const { control, handleSubmit, setError, setValue, getValues, formState } = form;

  // New entries default to today in the user's own time zone (only known in the browser).
  useEffect(() => {
    if (!getValues("date")) setValue("date", toIsoDate(new Date()));
  }, [getValues, setValue]);

  const descriptionLength = useWatch({ control, name: "description" })?.length ?? 0;

  const submit = handleSubmit(async (values) => {
    const result = await onSubmit(formValuesToInput(values));
    if (result.ok) {
      onSuccess?.(result.data);
      return;
    }
    const fieldErrors = result.fieldErrors ?? {};
    if (fieldErrors.description) setError("description", { message: fieldErrors.description });
    if (fieldErrors.date) setError("date", { message: fieldErrors.date });
    if (fieldErrors.durationMinutes) setError("hours", { message: fieldErrors.durationMinutes });
    toast.error(result.error);
  });

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Controller
          name="description"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel htmlFor="worklog-description">Description</FieldLabel>
              <Textarea
                {...field}
                id="worklog-description"
                placeholder="What did you work on?"
                rows={4}
                maxLength={MAX_DESCRIPTION_LENGTH}
                aria-invalid={fieldState.invalid || undefined}
                className="resize-y"
              />
              <div className="flex justify-between gap-2">
                <FieldError errors={[fieldState.error]} />
                <FieldDescription className="ml-auto text-xs tabular-nums">
                  {descriptionLength}/{MAX_DESCRIPTION_LENGTH}
                </FieldDescription>
              </div>
            </Field>
          )}
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <Controller
            name="date"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel htmlFor="worklog-date">Date</FieldLabel>
                <DatePicker
                  id="worklog-date"
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    field.onBlur();
                  }}
                  invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Controller
            name="hours"
            control={control}
            render={({ field: hours, fieldState: hoursState }) => (
              <Controller
                name="minutes"
                control={control}
                render={({ field: minutes, fieldState: minutesState }) => (
                  <Field data-invalid={hoursState.invalid || minutesState.invalid || undefined}>
                    <FieldLabel htmlFor="worklog-duration">Duration</FieldLabel>
                    <DurationInput
                      id="worklog-duration"
                      hours={hours.value}
                      minutes={minutes.value}
                      onHoursChange={(value) => {
                        hours.onChange(value);
                        void form.trigger(["hours", "minutes"]);
                      }}
                      onMinutesChange={(value) => {
                        minutes.onChange(value);
                        void form.trigger(["hours", "minutes"]);
                      }}
                      invalid={hoursState.invalid || minutesState.invalid}
                    />
                    <FieldError errors={[hoursState.error, minutesState.error]} />
                  </Field>
                )}
              />
            )}
          />
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {onCancel ? (
            <Button type="button" variant="outline" size="lg" onClick={onCancel} disabled={formState.isSubmitting}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" size="lg" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {formState.isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
