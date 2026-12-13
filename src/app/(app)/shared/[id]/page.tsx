import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Eye } from "lucide-react";
import { WorkLogStats } from "@/components/dashboard/work-log-stats";
import { DataError } from "@/components/worklogs/data-error";
import { WorkLogTable } from "@/components/worklogs/worklog-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isSharingEnabled } from "@/lib/config";
import { getSharedWorkLogs } from "@/lib/worklogs/queries";

export const metadata: Metadata = { title: "Shared work log" };

export default function SharedWorkLogPage(props: PageProps<"/shared/[id]">) {
  if (!isSharingEnabled) notFound();

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2.5 mb-3">
        <Link href="/shared">
          <ArrowLeft aria-hidden /> Shared with me
        </Link>
      </Button>
      <Suspense fallback={<SharedSkeleton />}>
        <SharedWorkLog params={props.params} />
      </Suspense>
    </>
  );
}

async function SharedWorkLog({ params }: { params: PageProps<"/shared/[id]">["params"] }) {
  const { id } = await params;
  const result = await getSharedWorkLogs(safeDecode(id));
  if (!result.ok) return <DataError message={result.error} />;

  const { workbook, logs } = result;
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{workbook.owner ?? workbook.name}</h1>
            <Badge variant="secondary" className="gap-1">
              <Eye className="size-3" aria-hidden /> View only
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{workbook.name}</p>
        </div>
        <Button variant="outline" asChild>
          <a href={workbook.shareUrl} target="_blank" rel="noopener noreferrer">
            Open in Excel <ExternalLink aria-hidden />
          </a>
        </Button>
      </div>
      <WorkLogStats logs={logs} />
      <WorkLogTable logs={logs} readOnly />
    </div>
  );
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function SharedSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-12 w-72" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-29.5 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
