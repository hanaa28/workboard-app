"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { filterWorkLogs, paginate, type SortDirection } from "@/lib/worklogs/filter";
import { formatDateLong, formatDuration, formatHours } from "@/lib/worklogs/format";
import type { WorkLog } from "@/lib/worklogs/schema";
import { DeleteWorkLogDialog } from "./delete-worklog-dialog";
import { EditWorkLogDialog } from "./edit-worklog-dialog";
import { EmptyState } from "./empty-state";
import { WorkLogToolbar, type DateFilter } from "./worklog-toolbar";

const PAGE_SIZE = 10;

/** Searchable, filterable table. `readOnly` (teammates' shared workbooks) hides add/edit/delete. */
export function WorkLogTable({ logs, readOnly = false }: { logs: WorkLog[]; readOnly?: boolean }) {
  const [search, setSearch] = useState("");
  const [range, setRange] = useState<DateFilter>({});
  const [sort, setSort] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<WorkLog | null>(null);
  const [deleting, setDeleting] = useState<WorkLog | null>(null);

  const filtered = useMemo(
    () => filterWorkLogs(logs, { search, from: range.from, to: range.to, sort }),
    [logs, search, range, sort],
  );
  const current = paginate(filtered, page, PAGE_SIZE);
  const filteredMinutes = useMemo(() => filtered.reduce((sum, log) => sum + log.durationMinutes, 0), [filtered]);
  const isFiltered = search.trim() !== "" || Boolean(range.from || range.to);

  return (
    <div className="space-y-4">
      <WorkLogToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        range={range}
        onRangeChange={(value) => {
          setRange(value);
          setPage(1);
        }}
      />

      <Card className="py-0">
        <CardContent className="px-0">
          {filtered.length === 0 ? (
            isFiltered ? (
              <EmptyState title="No matching entries" description="Try a different search or date range." />
            ) : readOnly ? (
              <EmptyState title="No work logs yet" description="This workbook doesn't have any entries yet." />
            ) : (
              <EmptyState
                title="No work logs yet"
                description="Entries you add will appear here and in the Excel sheet."
                action={{ href: "/logs/new", label: "Add work log" }}
              />
            )
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-full pl-4 sm:pl-6">Description</TableHead>
                  <TableHead aria-sort={sort === "desc" ? "descending" : "ascending"}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2.5 font-medium"
                      onClick={() => setSort((s) => (s === "desc" ? "asc" : "desc"))}
                    >
                      Date
                      {sort === "desc" ? <ArrowDown aria-hidden /> : <ArrowUp aria-hidden />}
                      <span className="sr-only">
                        {sort === "desc" ? "(newest first, click for oldest first)" : "(oldest first, click for newest first)"}
                      </span>
                    </Button>
                  </TableHead>
                  <TableHead className={readOnly ? "pr-4 text-right sm:pr-6" : "text-right"}>Duration</TableHead>
                  {readOnly ? null : (
                    <TableHead className="w-12 pr-4 sm:pr-6">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {current.items.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="max-w-0 pl-4 whitespace-normal sm:pl-6">
                      <p className="line-clamp-2 min-w-48 font-medium" title={log.description}>
                        {log.description}
                      </p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDateLong(log.date)}</TableCell>
                    <TableCell className={readOnly ? "pr-4 text-right font-medium tabular-nums sm:pr-6" : "text-right font-medium tabular-nums"}>
                      {formatDuration(log.durationMinutes)}
                    </TableCell>
                    {readOnly ? null : (
                      <TableCell className="pr-4 sm:pr-6">
                        <RowActions onEdit={() => setEditing(log)} onDelete={() => setDeleting(log)} />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {filtered.length > 0 ? (
        <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            Showing <span className="font-medium text-foreground">{current.start}</span>–
            <span className="font-medium text-foreground">{current.end}</span> of{" "}
            <span className="font-medium text-foreground">{filtered.length}</span> ·{" "}
            <span className="font-medium text-foreground">{formatHours(filteredMinutes)} h</span> total
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(current.page - 1)}
              disabled={current.page <= 1}
            >
              <ChevronLeft aria-hidden /> Previous
            </Button>
            <span className="tabular-nums">
              Page {current.page} of {current.pageCount}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(current.page + 1)}
              disabled={current.page >= current.pageCount}
            >
              Next <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>
      ) : null}

      {readOnly ? null : (
        <>
          <EditWorkLogDialog log={editing} onOpenChange={(open) => !open && setEditing(null)} />
          <DeleteWorkLogDialog log={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
        </>
      )}
    </div>
  );
}

function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Row actions">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 aria-hidden /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
