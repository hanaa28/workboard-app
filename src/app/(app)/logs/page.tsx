import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DataError } from "@/components/worklogs/data-error";
import { WorkLogTable } from "@/components/worklogs/worklog-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getWorkLogs } from "@/lib/worklogs/queries";

export const metadata: Metadata = { title: "Work Logs" };

export default function WorkLogsPage() {
  return (
    <>
      <PageHeader
        title="Work Logs"
        description="All entries from your Excel work log. Search, filter by date, edit or delete."
        actions={
          <Button asChild>
            <Link href="/logs/new">
              <Plus aria-hidden /> Add work log
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<TableSkeleton />}>
        <WorkLogsContent />
      </Suspense>
    </>
  );
}

async function WorkLogsContent() {
  const result = await getWorkLogs();
  if (!result.ok) return <DataError message={result.error} />;
  return <WorkLogTable logs={result.logs} />;
}

function TableSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="space-y-2 rounded-xl border p-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-10" />
        ))}
      </div>
    </div>
  );
}
