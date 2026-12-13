import Link from "next/link";
import { ClipboardList } from "lucide-react";

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-1">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <ClipboardList className="size-4.5" aria-hidden />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold text-white">WorkBoard</span>
        <span className="text-xs text-sidebar-foreground/60">Daily work log</span>
      </span>
    </Link>
  );
}
