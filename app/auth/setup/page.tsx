import Image from "next/image";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { firstName } from "@/lib/format";
import { SetupForm } from "./setup-form";

export const metadata = { title: "Set up your account" };

/** What each kind of user does in the app, shown once while they choose a password. */
const INTRO = {
  owner: {
    title: "This is your jobs app",
    points: [
      "New leads land on the Board. Offer each one to your trades in one tap.",
      "Pick the best quote and set the customer price. Your commission is worked out for you.",
      "The customer picks a time, the trade does the job, you approve it and mark it paid.",
    ],
  },
  trade: {
    title: "You'll get jobs from Elements Defence here",
    points: [
      "When a job in your trade comes in, you get an email. Open it and send your quote.",
      "If you win it, pick one of the customer's times. You both get a calendar invite.",
      "On the day: start the job, add before and after photos, and mark it done.",
    ],
  },
  agent: {
    title: "Send jobs to Elements Defence here",
    points: [
      "Add the property address, what needs doing and a few photos.",
      "See each job's progress, booking time and price in one place.",
      "You'll get an email when a job is booked and when it's done.",
    ],
  },
} as const;

export default async function SetupPage() {
  const session = await getSession();
  if (!session) redirect("/auth/login?setup=1");
  const intro = INTRO[session.profile.role];

  return (
    <main className="flex min-h-dvh justify-center bg-surface p-6">
      <div className="w-full max-w-sm space-y-6 pt-4">
        <Image src="/logo.png" alt="Elements Defence" width={150} height={67} priority />
        <div>
          <h1 className="text-2xl leading-[30px]">Welcome, {firstName(session.profile.full_name)}</h1>
          <p className="mt-1 text-[15px] text-charcoal">Choose a password so you can sign in any time without waiting for an email.</p>
        </div>

        <section className="rounded-xl bg-muted p-4">
          <h2 className="text-[17px] font-semibold">{intro.title}</h2>
          <ol className="mt-2 space-y-2 text-[15px]">
            {intro.points.map((p, i) => (
              <li key={p} className="flex gap-2">
                <span className="font-semibold text-brand">{i + 1}.</span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
        </section>

        <SetupForm email={session.profile.email ?? ""} />

        <p className="text-sm text-charcoal">
          Tip: add the app to your home screen. On iPhone tap Share, then Add to Home Screen. On Android tap the menu, then Install app.
        </p>
      </div>
    </main>
  );
}
