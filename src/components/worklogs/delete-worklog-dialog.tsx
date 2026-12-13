"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteWorkLog } from "@/lib/worklogs/actions";
import { formatDateLong, formatDuration } from "@/lib/worklogs/format";
import type { WorkLog } from "@/lib/worklogs/schema";

export function DeleteWorkLogDialog({
  log,
  onOpenChange,
}: {
  /** The entry to delete; `null` closes the dialog. */
  log: WorkLog | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    if (!log) return;
    startTransition(async () => {
      const result = await deleteWorkLog(log.id);
      if (result.ok) {
        toast.success("Work log deleted");
        onOpenChange(false);
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <AlertDialog open={log !== null} onOpenChange={(open) => !pending && onOpenChange(open)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this work log?</AlertDialogTitle>
          <AlertDialogDescription>
            The row will be removed from the Excel sheet. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {log ? (
          <div className="rounded-lg border bg-muted/50 p-3 text-sm">
            <p className="line-clamp-2 font-medium">{log.description}</p>
            <p className="mt-1 text-muted-foreground">
              {formatDateLong(log.date)} · {formatDuration(log.durationMinutes)}
            </p>
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault(); // keep the dialog open until the delete finishes
              confirm();
            }}
          >
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
