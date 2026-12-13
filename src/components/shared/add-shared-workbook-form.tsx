"use client";

import { useState, useTransition } from "react";
import { Link2, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { addSharedWorkbook } from "@/lib/worklogs/shared-actions";

/** Adds a teammate's workbook by pasting the share link they sent. */
export function AddSharedWorkbookForm() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await addSharedWorkbook(url);
      if (result.ok) {
        toast.success(`Added "${result.data.name}"`);
        setUrl("");
        setError(undefined);
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor="share-url">Add a shared workbook</FieldLabel>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="share-url"
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://contoso-my.sharepoint.com/:x:/g/personal/…"
              aria-invalid={error ? true : undefined}
              className="h-9 pl-9"
              disabled={pending}
            />
          </div>
          <Button type="submit" size="lg" disabled={pending || url.trim() === ""}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
            Add
          </Button>
        </div>
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          <FieldDescription>
            Ask a teammate to share their work log with you (Share › Can view › Copy link) and paste the link here.
          </FieldDescription>
        )}
      </Field>
    </form>
  );
}
