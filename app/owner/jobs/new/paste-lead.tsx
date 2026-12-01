"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { pasteLead } from "../../actions";

/** Paste a lead email (from an agent, a text, a voicemail transcript) and let the app fill the job in. */
export function PasteLead() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  if (!open) {
    return (
      <Button variant="outline" className="mb-6 w-full" onClick={() => setOpen(true)}>
        <Sparkles className="size-4" /> Paste a lead email instead
      </Button>
    );
  }
  return (
    <div className="mb-6 space-y-2 rounded-lg border border-brand-bright bg-accent/50 p-4">
      <p className="text-sm font-semibold">Paste the email. The app pulls out the customer, address and trade for you to check.</p>
      <Textarea aria-label="Lead email" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex gap-2">
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await pasteLead(text);
              if (!res.ok) return void toast.error(res.error);
              toast.success("Lead added. Check the details, then offer it.");
              router.push(`/owner/jobs/${res.data!.id}`);
            })
          }
        >
          {pending ? "Reading…" : "Create draft job"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
