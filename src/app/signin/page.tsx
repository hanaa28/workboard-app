import { Suspense } from "react";
import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";
import { signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign in" };

/** Only allow redirects back into this app. */
function safeCallback(value: string | string[] | undefined): string {
  const url = Array.isArray(value) ? value[0] : value;
  return url && url.startsWith("/") && !url.startsWith("//") ? url : "/";
}

export default function SignInPage(props: PageProps<"/signin">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-secondary to-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <span className="mx-auto mb-2 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ClipboardList className="size-6" aria-hidden />
          </span>
          <CardTitle className="text-xl">Welcome to WorkBoard</CardTitle>
          <CardDescription>Sign in with your Microsoft work account to open your Excel work log.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<SignInButton callbackUrl="/" />}>
            <SignInForm searchParams={props.searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function SignInForm({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const params = await searchParams;
  return (
    <div className="space-y-3">
      {params.expired ? (
        <p className="rounded-lg bg-secondary px-3 py-2 text-center text-sm text-secondary-foreground">
          Your session expired. Please sign in again.
        </p>
      ) : null}
      <SignInButton callbackUrl={safeCallback(params.callbackUrl)} />
    </div>
  );
}

function SignInButton({ callbackUrl }: { callbackUrl: string }) {
  return (
    <form
      action={async () => {
        "use server";
        await signIn("microsoft-entra-id", { redirectTo: callbackUrl });
      }}
    >
      <Button type="submit" size="lg" className="w-full">
        <MicrosoftLogo />
        Sign in with Microsoft
      </Button>
    </form>
  );
}

function MicrosoftLogo() {
  return (
    <svg viewBox="0 0 21 21" className="size-4" aria-hidden>
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}
