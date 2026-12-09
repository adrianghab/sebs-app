import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Link expired" };

export default function AuthErrorPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <h1 className="text-2xl">That link has expired</h1>
        <p className="text-[15px] text-charcoal">
          Email links work once and last 24 hours. Get a new one from the sign-in page with &quot;Email me a link&quot;.
        </p>
        <Button asChild size="lg" className="w-full">
          <Link href="/auth/login?setup=1">Get a new link</Link>
        </Button>
      </div>
    </main>
  );
}
