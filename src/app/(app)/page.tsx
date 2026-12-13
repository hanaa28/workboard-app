import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { RecentLogs } from "@/components/dashboard/recent-logs";
import { WorkLogStats } from "@/components/dashboard/work-log-stats";
import { DataError } from "@/components/worklogs/data-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getWorkLogs } from "@/lib/worklogs/queries";
import { recentLogs } from "@/lib/worklogs/stats";

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="A summary of your daily work activities."
        actions={
          <Button asChild>
            <Link href="/logs/new">
              <Plus aria-hidden /> Add work log
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </>
  );
}

async function DashboardContent() {
  const result = await getWorkLogs();
  if (!result.ok) return <DataError message={result.error} />;

  return (
    <div className="space-y-6">
      <WorkLogStats logs={result.logs} />
      <RecentLogs logs={recentLogs(result.logs, 5)} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-29.5 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
