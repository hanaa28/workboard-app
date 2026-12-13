import { CalendarClock, CalendarRange, Clock } from "lucide-react";
import { config } from "@/lib/config";
import { formatHours } from "@/lib/worklogs/format";
import type { WorkLog } from "@/lib/worklogs/schema";
import { computeStats, todayIso } from "@/lib/worklogs/stats";
import { StatCard } from "./stat-card";

/** Total / this week / today hours for a set of entries. */
export function WorkLogStats({ logs }: { logs: WorkLog[] }) {
  const stats = computeStats(logs, todayIso(config.timeZone));
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard label="Total hours" value={formatHours(stats.totalMinutes)} unit="h" hint="All time" icon={Clock} />
      <StatCard label="This week" value={formatHours(stats.weekMinutes)} unit="h" hint="Monday to Sunday" icon={CalendarRange} />
      <StatCard label="Today" value={formatHours(stats.todayMinutes)} unit="h" icon={CalendarClock} />
    </div>
  );
}
