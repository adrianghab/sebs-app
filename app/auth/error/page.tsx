import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Sign-in problem" };

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <h1 className="text-xl">That sign-in link didn&apos;t work</h1>
        <p className="text-sm text-muted-foreground">
          {error ?? "Links expire after an hour and only work once."} Request a new one.
        </p>
        <Button asChild size="lg">
          <Link href="/auth/login">Back to sign in</Link>
        </Button>
      </div>
    </main>
  );
}
