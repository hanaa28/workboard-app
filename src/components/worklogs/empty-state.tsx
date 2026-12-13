import Link from "next/link";
import { Inbox, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-secondary text-primary">
        <Inbox className="size-5" aria-hidden />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action ? (
        <Button size="sm" asChild className="mt-1">
          <Link href={action.href}>
            <Plus aria-hidden /> {action.label}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
