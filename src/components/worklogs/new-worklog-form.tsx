"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createWorkLog } from "@/lib/worklogs/actions";
import { WorkLogForm } from "./worklog-form";

export function NewWorkLogForm() {
  const router = useRouter();

  return (
    <WorkLogForm
      submitLabel="Save work log"
      onSubmit={createWorkLog}
      onSuccess={() => {
        toast.success("Work log added");
        router.push("/logs");
      }}
      onCancel={() => router.back()}
    />
  );
}
