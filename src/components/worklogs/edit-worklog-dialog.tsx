"use client";

import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateWorkLog } from "@/lib/worklogs/actions";
import { workLogToFormValues, type WorkLog } from "@/lib/worklogs/schema";
import { WorkLogForm } from "./worklog-form";

export function EditWorkLogDialog({
  log,
  onOpenChange,
}: {
  /** The entry being edited; `null` closes the dialog. */
  log: WorkLog | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={log !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit work log</DialogTitle>
          <DialogDescription>Changes are saved to the Excel sheet.</DialogDescription>
        </DialogHeader>
        {log ? (
          <WorkLogForm
            key={log.id}
            defaultValues={workLogToFormValues(log)}
            submitLabel="Save changes"
            onSubmit={(input) => updateWorkLog(log.id, input)}
            onSuccess={() => {
              toast.success("Work log updated");
              onOpenChange(false);
            }}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
