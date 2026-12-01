"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, inputClass } from "@/components/field";
import { PhotoUploader } from "@/components/photo-uploader";
import { TimeWindowPicker } from "@/components/time-window-picker";
import type { ActionResult } from "@/lib/actions";
import { timeWindow } from "@/lib/format";
import {
  addJobPhoto,
  addNote,
  declineOffer,
  flagProblem,
  markDone,
  pickTime,
  proposeTimes,
  quoteOffer,
  startJob,
} from "../../actions";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  function run(fn: () => Promise<ActionResult>, success: string, after?: () => void) {
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      toast.success(success);
      after?.();
      router.refresh();
    });
  }
  return { pending, run };
}

export function QuoteForm({ jobId, offerId, existing, existingNote }: { jobId: string; offerId: string; existing?: number | null; existingNote?: string | null }) {
  const { pending, run } = useAction();
  const [quote, setQuote] = useState(existing ? String(existing / 100) : "");
  const [note, setNote] = useState(existingNote ?? "");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => quoteOffer(jobId, offerId, quote, note), existing ? "Quote updated" : "Quote sent to Seb");
      }}
    >
      <Field label="Your price incl. GST (AUD)" htmlFor="quote">
        <Input id="quote" inputMode="decimal" placeholder="e.g. 2500" className="h-12 text-lg" value={quote} onChange={(e) => setQuote(e.target.value)} required />
      </Field>
      <Field label="Anything Seb should know (optional)" htmlFor="note" hint="Options, timing, what's included.">
        <Textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Sending…" : existing ? "Update quote" : "Send quote"}
      </Button>
    </form>
  );
}

export function DeclineButton({ jobId, offerId }: { jobId: string; offerId: string }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="w-full">
          Not for me
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pass on this job?</DialogTitle>
          <DialogDescription>A quick reason helps Seb send you the right work.</DialogDescription>
        </DialogHeader>
        <Field label="Reason (optional)" htmlFor="reason">
          <Input id="reason" className={inputClass} placeholder="Booked out, too far, not my trade…" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button disabled={pending} onClick={() => run(() => declineOffer(jobId, offerId, reason), "Passed", () => setOpen(false))}>
            Pass
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PickTime({
  jobId,
  options,
  proposed,
}: {
  jobId: string;
  options: { id: string; starts_at: string; ends_at: string }[];
  proposed: { id: string; starts_at: string; ends_at: string }[];
}) {
  const { pending, run } = useAction();
  const [proposing, setProposing] = useState(false);

  if (proposed.length && !proposing) {
    return (
      <div className="space-y-2 text-sm">
        <p>You suggested these times. Waiting for the customer to pick one:</p>
        <ul className="list-disc pl-5">
          {proposed.map((o) => (
            <li key={o.id}>{timeWindow(o.starts_at, o.ends_at)}</li>
          ))}
        </ul>
        <Button variant="outline" onClick={() => setProposing(true)}>
          Change my suggestions
        </Button>
      </div>
    );
  }

  if (proposing || !options.length) {
    return (
      <div className="space-y-3">
        {!options.length ? (
          <p className="text-sm text-muted-foreground">
            The customer hasn&apos;t offered times yet. You&apos;ll get an email when they do, or suggest some now.
          </p>
        ) : (
          <p className="text-sm">Suggest up to 3 times. The customer picks one.</p>
        )}
        <TimeWindowPicker
          submitLabel="Send to the customer"
          pending={pending}
          onSubmit={(w) => run(() => proposeTimes(jobId, w), "Sent to the customer", () => setProposing(false))}
        />
        {options.length ? (
          <Button variant="ghost" className="w-full" onClick={() => setProposing(false)}>
            Back to the customer&apos;s times
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm">The customer can do any of these. Tap the one that suits you:</p>
      {options.map((o) => (
        <Button
          key={o.id}
          variant="outline"
          size="lg"
          className="h-14 w-full justify-start text-base"
          disabled={pending}
          onClick={() => run(() => pickTime(jobId, o.id), "Booked in. Calendar invites sent.")}
        >
          {timeWindow(o.starts_at, o.ends_at)}
        </Button>
      ))}
      <Button variant="ghost" className="w-full" onClick={() => setProposing(true)}>
        None of these work
      </Button>
    </div>
  );
}

export function StartJobButton({ jobId }: { jobId: string }) {
  const { pending, run } = useAction();
  return (
    <Button size="lg" className="h-14 w-full text-base" disabled={pending} onClick={() => run(() => startJob(jobId), "Job started")}>
      {pending ? "Starting…" : "I'm on site, start the job"}
    </Button>
  );
}

export function JobPhotoButtons({ jobId }: { jobId: string }) {
  const router = useRouter();
  const onUploaded = (kind: "before" | "after") => async (path: string) => {
    const res = await addJobPhoto(jobId, kind, path);
    router.refresh();
    return res;
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      <PhotoUploader jobId={jobId} kind="before" label="Before photos" onUploaded={onUploaded("before")} />
      <PhotoUploader jobId={jobId} kind="after" label="After photos" onUploaded={onUploaded("after")} />
    </div>
  );
}

export function NoteForm({ jobId }: { jobId: string }) {
  const { pending, run } = useAction();
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"note" | "upsell">("upsell");
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addNote(jobId, kind, body), kind === "upsell" ? "Sent to Seb. You get 10% if it goes ahead." : "Note saved", () => setBody(""));
      }}
    >
      <div className="flex gap-2">
        <Button type="button" size="sm" variant={kind === "upsell" ? "default" : "outline"} onClick={() => setKind("upsell")}>
          Spotted other work
        </Button>
        <Button type="button" size="sm" variant={kind === "note" ? "default" : "outline"} onClick={() => setKind("note")}>
          General note
        </Button>
      </div>
      <Textarea
        aria-label="Note"
        rows={3}
        placeholder={kind === "upsell" ? "e.g. Gutters rusted through on the east side, worth replacing." : "Anything Seb should know about this job."}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {kind === "upsell" ? <p className="text-xs text-muted-foreground">If Seb closes it, you earn 10% of that job.</p> : null}
      <Button type="submit" variant="outline" disabled={pending || body.trim().length < 3}>
        Send to Seb
      </Button>
    </form>
  );
}

export function ProblemButton({ jobId }: { jobId: string }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"cant_complete" | "return_visit">("return_visit");
  const [body, setBody] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full border-warning text-ink">
          Report a problem
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report a problem</DialogTitle>
          <DialogDescription>Seb sorts it out with the customer.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant={kind === "return_visit" ? "default" : "outline"} onClick={() => setKind("return_visit")}>
            Need to come back
          </Button>
          <Button type="button" size="sm" variant={kind === "cant_complete" ? "default" : "outline"} onClick={() => setKind("cant_complete")}>
            Can&apos;t complete
          </Button>
        </div>
        <Field label="What happened?" htmlFor="problem">
          <Textarea id="problem" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button disabled={pending || body.trim().length < 3} onClick={() => run(() => flagProblem(jobId, kind, body), "Seb has been told", () => setOpen(false))}>
            Send to Seb
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DoneButton({ jobId, hasAfter }: { jobId: string; hasAfter: boolean }) {
  const { pending, run } = useAction();
  return (
    <div className="space-y-1">
      <Button size="lg" className="h-14 w-full text-base" disabled={pending || !hasAfter} onClick={() => run(() => markDone(jobId), "Nice work. Seb will check and invoice.")}>
        {pending ? "Saving…" : "Job done"}
      </Button>
      {!hasAfter ? <p className="text-center text-xs text-muted-foreground">Add at least one after photo first.</p> : null}
    </div>
  );
}
