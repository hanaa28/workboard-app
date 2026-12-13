"use client";

import { endOfMonth, endOfWeek, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { CalendarIcon, Search, X } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { formatDateShort, toIsoDate } from "@/lib/worklogs/format";
import { cn } from "@/lib/utils";

export type DateFilter = { from?: string; to?: string };

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  range: DateFilter;
  onRangeChange: (range: DateFilter) => void;
};

function presets(): { label: string; range: DateFilter }[] {
  const now = new Date();
  const today = toIsoDate(now);
  return [
    { label: "Today", range: { from: today, to: today } },
    {
      label: "This week",
      range: {
        from: toIsoDate(startOfWeek(now, { weekStartsOn: 1 })),
        to: toIsoDate(endOfWeek(now, { weekStartsOn: 1 })),
      },
    },
    { label: "This month", range: { from: toIsoDate(startOfMonth(now)), to: toIsoDate(endOfMonth(now)) } },
  ];
}

function rangeLabel({ from, to }: DateFilter) {
  if (from && to) return from === to ? formatDateShort(from) : `${formatDateShort(from)} – ${formatDateShort(to)}`;
  if (from) return `From ${formatDateShort(from)}`;
  if (to) return `Until ${formatDateShort(to)}`;
  return "Filter by date";
}

export function WorkLogToolbar({ search, onSearchChange, range, onRangeChange }: Props) {
  const hasRange = Boolean(range.from || range.to);
  const selected: DateRange | undefined = hasRange
    ? { from: range.from ? parseISO(range.from) : undefined, to: range.to ? parseISO(range.to) : undefined }
    : undefined;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search descriptions…"
          aria-label="Search work logs"
          className="h-9 pl-9"
        />
      </div>

      <div className="flex gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn("h-9 flex-1 justify-start sm:w-64 sm:flex-none", !hasRange && "text-muted-foreground")}
            >
              <CalendarIcon aria-hidden />
              <span className="truncate">{rangeLabel(range)}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <div className="flex flex-wrap gap-1.5 p-3">
              {presets().map((preset) => (
                <Button key={preset.label} variant="secondary" size="sm" onClick={() => onRangeChange(preset.range)}>
                  {preset.label}
                </Button>
              ))}
            </div>
            <Separator />
            <Calendar
              mode="range"
              selected={selected}
              defaultMonth={selected?.from}
              onSelect={(value) =>
                onRangeChange({
                  from: value?.from ? toIsoDate(value.from) : undefined,
                  to: value?.to ? toIsoDate(value.to) : undefined,
                })
              }
              numberOfMonths={1}
            />
          </PopoverContent>
        </Popover>
        {hasRange ? (
          <Button variant="ghost" size="icon" className="size-9" onClick={() => onRangeChange({})} aria-label="Clear date filter">
            <X />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
