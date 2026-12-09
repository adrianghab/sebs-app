import Image from "next/image";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const { setup } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface p-6">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-2">
          <Image src="/logo.png" alt="Elements Defence" width={220} height={99} priority />
          <p className="text-[15px] text-charcoal">Jobs, trades and quotes in one place</p>
        </div>
        <LoginForm startWithLink={setup === "1"} />
      </div>
    </main>
  );
}
