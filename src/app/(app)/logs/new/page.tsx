import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { NewWorkLogForm } from "@/components/worklogs/new-worklog-form";

export const metadata: Metadata = { title: "Add Work Log" };

export default function NewWorkLogPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add Work Log" description="Record a task or activity. It is saved straight to the Excel sheet." />
      <Card>
        <CardContent>
          <NewWorkLogForm />
        </CardContent>
      </Card>
    </div>
  );
}
