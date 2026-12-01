"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TimeWindowPicker } from "@/components/time-window-picker";
import { timeWindow } from "@/lib/format";
import { customerPickTime, submitCustomerTimes } from "./actions";

type Opt = { id: string; starts_at: string; ends_at: string };

export function CustomerTimes({ token, tradeTimes, myTimes, tradeName }: { token: string; tradeTimes: Opt[]; myTimes: Opt[]; tradeName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  if (tradeTimes.length) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold">{tradeName} suggested these times. Tap one to book it:</p>
        {tradeTimes.map((o) => (
          <Button
            key={o.id}
            variant="outline"
            size="lg"
            className="h-14 w-full justify-start text-base"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await customerPickTime(token, o.id);
                if (!res.ok) return void toast.error(res.error);
                toast.success("Booked. Check your email for the invite.");
                router.refresh();
              })
            }
          >
            {timeWindow(o.starts_at, o.ends_at)}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {myTimes.length ? (
        <div className="rounded-md bg-accent p-3 text-sm">
          <p className="font-semibold">Thanks, we&apos;ve sent these to {tradeName}:</p>
          <ul className="list-disc pl-5">
            {myTimes.map((o) => (
              <li key={o.id}>{timeWindow(o.starts_at, o.ends_at)}</li>
            ))}
          </ul>
          <p className="mt-1">You&apos;ll get a confirmation once they lock one in. You can change them below.</p>
        </div>
      ) : (
        <p className="text-sm">Pick up to three times that work. {tradeName} will choose one and you&apos;ll get a calendar invite.</p>
      )}
      <TimeWindowPicker
        submitLabel={myTimes.length ? "Update my times" : "Send my times"}
        pending={pending}
        onSubmit={(windows) =>
          start(async () => {
            const res = await submitCustomerTimes(token, windows);
            if (!res.ok) return void toast.error(res.error);
            toast.success("Sent. We'll confirm soon.");
            router.refresh();
          })
        }
      />
    </div>
  );
}
