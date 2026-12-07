import { CircleAlert, CircleCheck, CircleDashed } from "lucide-react";
import { requireOwner } from "@/lib/auth";
import { setupChecks, type CheckState } from "@/lib/setup-status";
import { siteUrl } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata = { title: "Settings" };

const ICON = { ok: CircleCheck, todo: CircleDashed, problem: CircleAlert } satisfies Record<CheckState, unknown>;
const TONE = { ok: "text-brand", todo: "text-muted-foreground", problem: "text-danger" } satisfies Record<CheckState, string>;
const WORD = { ok: "Working", todo: "Not set up", problem: "Needs fixing" } satisfies Record<CheckState, string>;

export default async function SettingsPage() {
  const { profile } = await requireOwner();
  const checks = await setupChecks();
  const problems = checks.filter((c) => c.state === "problem").length;
  const url = siteUrl();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Settings</h1>
        <p className="text-sm text-muted-foreground">
          {problems ? `${problems === 1 ? "1 thing needs" : `${problems} things need`} fixing before the app works fully.` : "Everything that's switched on is working."}
        </p>
      </div>

      <section className="border-t pt-5">
        <h2 className="mb-1 text-[17px] font-semibold">Connections</h2>
        <ul className="divide-y border-y">
          {checks.map((c) => {
            const Icon = ICON[c.state];
            return (
              <li key={c.key} className="flex gap-3 py-4">
                <Icon className={cn("mt-0.5 size-5 shrink-0", TONE[c.state])} aria-hidden />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold">{c.label}</p>
                    <p className={cn("text-xs font-semibold", TONE[c.state])}>{WORD[c.state]}</p>
                  </div>
                  <p className="text-muted-foreground">{c.detail}</p>
                  {c.fix ? <p className="mt-1 text-xs text-muted-foreground">To set up: {c.fix}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-2 border-t pt-5 text-[15px]">
        <h2 className="text-base">The app</h2>
        <p>
          Signed in as <strong>{profile.email}</strong>.
        </p>
        <p>
          App address for trades and agents: <a href={url} className="font-semibold text-brand underline">{url.replace(/^https?:\/\//, "")}</a>
        </p>
        <p className="text-muted-foreground">
          Add it to your home screen so it opens like an app: on iPhone tap Share, then Add to Home Screen; on Android tap the menu, then Install app.
        </p>
      </section>
    </div>
  );
}
