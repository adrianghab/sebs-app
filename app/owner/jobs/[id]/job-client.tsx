"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Mail, Pencil } from "lucide-react";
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
import { Field, inputClass, selectClass } from "@/components/field";
import { PhotoUploader } from "@/components/photo-uploader";
import type { ActionResult } from "@/lib/actions";
import { money, parseMoney } from "@/lib/format";
import {
  addLeadPhoto,
  approveJob,
  cancelJob,
  createUpsellJob,
  markPaid,
  offerJob,
  pickWinner,
  resolveProblem,
  updateFinancials,
  updateJob,
} from "../../actions";
import { emailBookingLink } from "./booking-actions";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  function run<T>(fn: () => Promise<ActionResult<T>>, success?: string | ((data?: T) => string), after?: (data?: T) => void) {
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (success) toast.success(typeof success === "function" ? success(res.data) : success);
      after?.(res.data);
      router.refresh();
    });
  }
  return { pending, run };
}

// ---------------------------------------------------------------------------
export function OfferButton({ jobId, disabled }: { jobId: string; disabled?: boolean }) {
  const { pending, run } = useAction();
  return (
    <Button
      size="lg"
      className="h-12"
      disabled={pending || disabled}
      onClick={() => run(() => offerJob(jobId), (d) => `Offered to ${d?.count} trade${d?.count === 1 ? "" : "s"}`)}
    >
      {pending ? "Offering…" : "Offer to trades"}
    </Button>
  );
}

export function PickWinnerButton({
  jobId,
  offerId,
  tradeName,
  quoteCents,
  commissionPct,
}: {
  jobId: string;
  offerId: string;
  tradeName: string;
  quoteCents: number;
  commissionPct: number;
}) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(String(quoteCents / 100));
  const cents = parseMoney(price) ?? 0;
  const commission = Math.round((cents * commissionPct) / 100);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Pick</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Go with {tradeName}?</DialogTitle>
          <DialogDescription>
            Their quote is {money(quoteCents)}. Set the price the customer pays. The other trades are told it went elsewhere.
          </DialogDescription>
        </DialogHeader>
        <Field label="Customer price (AUD)" htmlFor="price">
          <Input id="price" inputMode="decimal" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <p className="text-sm">
          Your {commissionPct}%: <strong>{money(commission)}</strong> · Trade receives{" "}
          <strong>{money(Math.max(cents - commission, 0))}</strong>
        </p>
        <DialogFooter>
          <Button
            disabled={pending}
            onClick={() => run(() => pickWinner(jobId, offerId, price), `${tradeName} has the job`, () => setOpen(false))}
          >
            {pending ? "Saving…" : "Confirm"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ApproveButton({ jobId }: { jobId: string }) {
  const { pending, run } = useAction();
  return (
    <Button size="lg" className="h-12" disabled={pending} onClick={() => run(() => approveJob(jobId), "Approved. Invoice created.")}>
      {pending ? "Approving…" : "Approve and invoice"}
    </Button>
  );
}

export function MarkPaidButton({ jobId }: { jobId: string }) {
  const { pending, run } = useAction();
  return (
    <Button size="lg" className="h-12" disabled={pending} onClick={() => run(() => markPaid(jobId), "Marked paid")}>
      {pending ? "Saving…" : "Mark paid"}
    </Button>
  );
}

export function CancelJobButton({ jobId }: { jobId: string }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-danger">
          Cancel job
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this job?</DialogTitle>
          <DialogDescription>Trades with open offers are told it&apos;s no longer available.</DialogDescription>
        </DialogHeader>
        <Field label="Reason" htmlFor="reason">
          <Input id="reason" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="destructive" disabled={pending} onClick={() => run(() => cancelJob(jobId, reason), "Job cancelled", () => setOpen(false))}>
            Cancel job
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LeadPhotos({ jobId }: { jobId: string }) {
  const router = useRouter();
  return (
    <PhotoUploader
      jobId={jobId}
      kind="lead"
      label="Add photos"
      onUploaded={async (path) => {
        const res = await addLeadPhoto(jobId, path);
        router.refresh();
        return res;
      }}
    />
  );
}

export function EditJobButton({
  job,
  categories,
}: {
  job: { id: string; address: string; suburb: string | null; category: string | null; description: string };
  categories: { slug: string; label: string }[];
}) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ address: job.address, suburb: job.suburb ?? "", category: job.category ?? "", description: job.description });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Pencil className="size-4" /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit job</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Address" htmlFor="e-address">
            <Input id="e-address" className={inputClass} value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} />
          </Field>
          <Field label="Suburb" htmlFor="e-suburb">
            <Input id="e-suburb" className={inputClass} value={v.suburb} onChange={(e) => setV({ ...v, suburb: e.target.value })} />
          </Field>
          <Field label="Trade" htmlFor="e-category">
            <select id="e-category" className={selectClass} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="What needs doing" htmlFor="e-description">
            <Textarea id="e-description" rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          </Field>
        </div>
        <DialogFooter>
          <Button disabled={pending} onClick={() => run(() => updateJob({ id: job.id, ...v }), "Saved", () => setOpen(false))}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MoneyEditor({
  jobId,
  priceCents,
  commissionPct,
  upsellSharePct,
  showUpsell,
  locked,
}: {
  jobId: string;
  priceCents: number | null;
  commissionPct: number;
  upsellSharePct: number;
  showUpsell: boolean;
  locked: boolean;
}) {
  const { pending, run } = useAction();
  const [price, setPrice] = useState(priceCents !== null ? String(priceCents / 100) : "");
  const [pct, setPct] = useState(String(commissionPct));
  const [upsell, setUpsell] = useState(String(upsellSharePct));
  if (locked) return null;
  return (
    <form
      className="grid gap-3 sm:grid-cols-4 sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateFinancials(jobId, { customerPrice: price, commissionPct: pct, upsellSharePct: showUpsell ? upsell : undefined }), "Saved");
      }}
    >
      <Field label="Customer price" htmlFor="m-price">
        <Input id="m-price" inputMode="decimal" className={inputClass} placeholder="e.g. 3000" value={price} onChange={(e) => setPrice(e.target.value)} />
      </Field>
      <Field label="Your commission %" htmlFor="m-pct">
        <Input id="m-pct" inputMode="decimal" className={inputClass} value={pct} onChange={(e) => setPct(e.target.value)} />
      </Field>
      {showUpsell ? (
        <Field label="Upsell share %" htmlFor="m-upsell">
          <Input id="m-upsell" inputMode="decimal" className={inputClass} value={upsell} onChange={(e) => setUpsell(e.target.value)} />
        </Field>
      ) : null}
      <Button type="submit" variant="outline" className="h-11" disabled={pending}>
        Save
      </Button>
    </form>
  );
}

export function ResolveProblemButton({ noteId, jobId }: { noteId: string; jobId: string }) {
  const { pending, run } = useAction();
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => resolveProblem(noteId, jobId), "Marked resolved")}>
      <Check className="size-4" /> Resolved
    </Button>
  );
}

export function UpsellButton({
  noteId,
  body,
  categories,
}: {
  noteId: string;
  body: string;
  categories: { slug: string; label: string }[];
}) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState(body);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Make it a job</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New job from this note</DialogTitle>
          <DialogDescription>Same customer and address. The trade who spotted it earns their upsell share if it goes ahead.</DialogDescription>
        </DialogHeader>
        <Field label="Trade" htmlFor="u-category">
          <select id="u-category" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Choose…</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What needs doing" htmlFor="u-description">
          <Textarea id="u-description" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button
            disabled={pending || !category}
            onClick={() =>
              run(() => createUpsellJob(noteId, category, description), "Upsell job created", (d) => {
                setOpen(false);
                if (d?.id) router.push(`/owner/jobs/${d.id}`);
              })
            }
          >
            Create job
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BookingLink({ jobId, url, canEmail }: { jobId: string; url: string; canEmail: boolean }) {
  const { pending, run } = useAction();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      {canEmail ? (
        <Button disabled={pending} onClick={() => run(() => emailBookingLink(jobId), "Booking link emailed to the customer")}>
          <Mail className="size-4" /> Email booking link
        </Button>
      ) : null}
      <Button
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          toast.success("Link copied. Paste it into a text to the customer.");
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link
      </Button>
    </div>
  );
}
