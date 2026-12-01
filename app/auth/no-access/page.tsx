import { LogoutButton } from "@/components/logout-button";

export const metadata = { title: "No access yet" };

export default function NoAccessPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <h1 className="text-xl">You&apos;re signed in, but not set up yet</h1>
        <p className="text-sm text-muted-foreground">
          Seb needs to add your business before you can see jobs. Give him a call, then sign in again.
        </p>
        <LogoutButton />
      </div>
    </main>
  );
}
