import { TriangleAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/** Shown when the workbook can't be read (configuration, permissions, locked file…). */
export function DataError({ message }: { message: string }) {
  return (
    <Card className="border-destructive/30">
      <CardContent className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        <div className="space-y-1">
          <p className="text-sm font-medium">Couldn&apos;t load the work log</p>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </CardContent>
    </Card>
  );
}
