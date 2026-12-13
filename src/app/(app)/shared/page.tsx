import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, FileSpreadsheet } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { AddSharedWorkbookForm } from "@/components/shared/add-shared-workbook-form";
import { RemoveSharedWorkbookButton } from "@/components/shared/remove-shared-workbook-button";
import { DataError } from "@/components/worklogs/data-error";
import { EmptyState } from "@/components/worklogs/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { isSharingEnabled } from "@/lib/config";
import { formatDateShort } from "@/lib/worklogs/format";
import { getSharedWorkbooks } from "@/lib/worklogs/queries";

export const metadata: Metadata = { title: "Shared with me" };

export default function SharedWorkbooksPage() {
  if (!isSharingEnabled) notFound();

  return (
    <>
      <PageHeader
        title="Shared with me"
        description="Work logs your teammates shared with you. You can view them, but only their owners can edit."
      />
      <div className="space-y-6">
        <Card>
          <CardContent>
            <AddSharedWorkbookForm />
          </CardContent>
        </Card>
        <Suspense fallback={<Skeleton className="h-48 rounded-xl" />}>
          <SharedWorkbookList />
        </Suspense>
      </div>
    </>
  );
}

async function SharedWorkbookList() {
  const result = await getSharedWorkbooks();
  if (!result.ok) return <DataError message={result.error} />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Workbooks</CardTitle>
        <CardDescription>Opened read-only, straight from the owner&apos;s OneDrive.</CardDescription>
      </CardHeader>
      <CardContent>
        {result.workbooks.length === 0 ? (
          <EmptyState title="Nothing shared yet" description="Paste a share link above to add a teammate's work log." />
        ) : (
          <ul className="divide-y">
            {result.workbooks.map((workbook) => (
              <li key={workbook.id} className="flex items-center gap-2 py-2 first:pt-0 last:pb-0">
                <Link
                  href={`/shared/${encodeURIComponent(workbook.id)}`}
                  className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 transition-colors hover:bg-accent"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                    <FileSpreadsheet className="size-4.5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{workbook.owner ?? workbook.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {workbook.owner ? `${workbook.name} · ` : ""}added {formatDateShort(workbook.addedAt.slice(0, 10))}
                    </span>
                  </span>
                  <Badge variant="secondary" className="hidden sm:inline-flex">
                    View only
                  </Badge>
                  <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
                <RemoveSharedWorkbookButton id={workbook.id} name={workbook.name} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
