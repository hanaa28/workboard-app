import Link from "next/link";
import { ArrowRight, CalendarDays, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/worklogs/empty-state";
import { formatDateShort, formatDuration } from "@/lib/worklogs/format";
import type { WorkLog } from "@/lib/worklogs/schema";

export function RecentLogs({ logs }: { logs: WorkLog[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent entries</CardTitle>
        <CardDescription>Your latest work log activity</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/logs">
              View all <ArrowRight aria-hidden />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {logs.length === 0 ? (
          <EmptyState
            title="No entries yet"
            description="Add your first work log to see it here."
            action={{ href: "/logs/new", label: "Add work log" }}
          />
        ) : (
          <ul className="divide-y">
            {logs.map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-medium">{log.description}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5" aria-hidden />
                    {formatDateShort(log.date)}
                  </p>
                </div>
                <Badge variant="secondary" className="shrink-0 gap-1 tabular-nums">
                  <Clock className="size-3" aria-hidden />
                  {formatDuration(log.durationMinutes)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
