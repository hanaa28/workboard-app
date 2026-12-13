"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="mx-auto max-w-lg">
      <CardContent className="flex flex-col items-center gap-3 py-6 text-center">
        <TriangleAlert className="size-8 text-destructive" aria-hidden />
        <div className="space-y-1">
          <p className="font-medium">Something went wrong</p>
          <p className="text-sm text-muted-foreground">
            The work log couldn&apos;t be loaded. Check your connection and try again.
          </p>
        </div>
        <Button variant="outline" onClick={reset}>
          <RotateCcw aria-hidden /> Try again
        </Button>
      </CardContent>
    </Card>
  );
}
