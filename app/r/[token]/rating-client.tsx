"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { submitRating } from "./actions";

/** Same thank-you and the same Google link for every rating (no review gating). */
export function Thanks({ googleUrl }: { googleUrl: string | null }) {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-5">
      <h1 className="text-xl">Thanks for letting us know</h1>
      <p className="text-sm">Seb reads every one of these.</p>
      {googleUrl ? (
        <>
          <p className="text-sm">If you have a minute, a Google review helps other locals find us.</p>
          <Button asChild variant="outline">
            <a href={googleUrl} target="_blank" rel="noreferrer">
              Leave a Google review
            </a>
          </Button>
        </>
      ) : null}
    </div>
  );
}

export function RatingForm({ token, googleUrl }: { token: string; googleUrl: string | null }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  if (done) return <Thanks googleUrl={googleUrl} />;
  return (
    <div className="space-y-4">
      <div className="flex justify-between" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            onClick={() => setRating(n)}
            className="p-1"
          >
            <Star className={cn("size-11", n <= rating ? "fill-brand-bright text-brand-bright" : "text-mist")} />
          </button>
        ))}
      </div>
      <Textarea aria-label="Comment" rows={4} placeholder="Anything we could do better? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <Button
        size="lg"
        className="h-12 w-full"
        disabled={!rating || pending}
        onClick={() =>
          start(async () => {
            const res = await submitRating(token, rating, comment);
            if (!res.ok) return void toast.error(res.error);
            setDone(true);
          })
        }
      >
        {pending ? "Sending…" : "Send"}
      </Button>
    </div>
  );
}
