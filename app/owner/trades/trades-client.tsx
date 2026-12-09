"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, inputClass } from "@/components/field";
import { cn } from "@/lib/utils";
import { addAgent, addCategory, addTrade, resendLoginEmail, setAgentActive, updateTrade } from "./actions";

type Category = { slug: string; label: string };
type Trade = {
  id: string;
  business_name: string;
  phone: string | null;
  categories: string[];
  licence_no: string | null;
  insurance_expiry: string | null;
  abn: string | null;
  active: boolean;
  profile: { full_name: string | null; email: string | null } | null;
};

export function TradeDialog({ categories, trade }: { categories: Category[]; trade?: Trade }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [v, setV] = useState({
    fullName: trade?.profile?.full_name ?? "",
    email: trade?.profile?.email ?? "",
    businessName: trade?.business_name ?? "",
    phone: trade?.phone ?? "",
    categories: trade?.categories ?? [],
    licenceNo: trade?.licence_no ?? "",
    insuranceExpiry: trade?.insurance_expiry ?? "",
    abn: trade?.abn ?? "",
    active: trade?.active ?? true,
  });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  const toggle = (slug: string) =>
    setV({ ...v, categories: v.categories.includes(slug) ? v.categories.filter((c) => c !== slug) : [...v.categories, slug] });

  function save() {
    start(async () => {
      const res = trade ? await updateTrade({ id: trade.id, ...v }) : await addTrade(v);
      if (!res.ok) return void toast.error(res.error);
      toast.success(trade ? "Saved" : `${v.businessName} added. Welcome email sent.`);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trade ? (
          <Button variant="outline" size="sm">
            Edit
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" /> Add trade
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{trade ? `Edit ${trade.business_name}` : "Add a trade"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          {!trade ? (
            <>
              <Field label="Their name" htmlFor="t-name">
                <Input id="t-name" className={inputClass} value={v.fullName} onChange={set("fullName")} />
              </Field>
              <Field label="Email" htmlFor="t-email" hint="They sign in with this. No password.">
                <Input id="t-email" type="email" className={inputClass} value={v.email} onChange={set("email")} />
              </Field>
            </>
          ) : null}
          <Field label="Business name" htmlFor="t-business">
            <Input id="t-business" className={inputClass} value={v.businessName} onChange={set("businessName")} />
          </Field>
          <Field label="Mobile" htmlFor="t-phone">
            <Input id="t-phone" type="tel" className={inputClass} value={v.phone} onChange={set("phone")} />
          </Field>
          <div className="grid gap-1.5">
            <span className="text-sm font-semibold">Trades they cover</span>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => toggle(c.slug)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm font-semibold",
                    v.categories.includes(c.slug) ? "border-brand bg-brand text-primary-foreground" : "bg-surface",
                  )}
                  aria-pressed={v.categories.includes(c.slug)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Licence no." htmlFor="t-licence">
              <Input id="t-licence" className={inputClass} value={v.licenceNo} onChange={set("licenceNo")} />
            </Field>
            <Field label="Insurance expiry" htmlFor="t-insurance">
              <Input id="t-insurance" type="date" className={inputClass} value={v.insuranceExpiry} onChange={set("insuranceExpiry")} />
            </Field>
          </div>
          <Field label="ABN" htmlFor="t-abn">
            <Input id="t-abn" inputMode="numeric" className={inputClass} value={v.abn} onChange={set("abn")} />
          </Field>
          {trade ? (
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-5 accent-[hsl(var(--brand))]" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
              Active (gets new job offers)
            </label>
          ) : null}
        </div>
        <DialogFooter>
          <Button disabled={pending} onClick={save}>
            {pending ? "Saving…" : trade ? "Save" : "Add and send welcome email"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AddCategoryForm() {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await addCategory(label);
          if (!res.ok) return void toast.error(res.error);
          toast.success("Trade type added");
          setLabel("");
          router.refresh();
        });
      }}
    >
      <Input aria-label="New trade type" placeholder="e.g. Tiling" className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} />
      <Button type="submit" variant="outline" className="h-11" disabled={pending || !label.trim()}>
        Add
      </Button>
    </form>
  );
}

export function AddAgentDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [v, setV] = useState({ fullName: "", email: "", agencyName: "", phone: "" });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Plus className="size-4" /> Add agent
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a real estate agent</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <Field label="Name" htmlFor="ag-name">
            <Input id="ag-name" className={inputClass} value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} />
          </Field>
          <Field label="Email" htmlFor="ag-email" hint="They sign in with this. No password.">
            <Input id="ag-email" type="email" className={inputClass} value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
          </Field>
          <Field label="Agency" htmlFor="ag-agency">
            <Input id="ag-agency" className={inputClass} placeholder="Bell Property" value={v.agencyName} onChange={(e) => setV({ ...v, agencyName: e.target.value })} />
          </Field>
          <Field label="Mobile" htmlFor="ag-phone">
            <Input id="ag-phone" type="tel" className={inputClass} value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </Field>
        </div>
        <DialogFooter>
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await addAgent(v);
                if (!res.ok) return void toast.error(res.error);
                toast.success(`${v.fullName} added. Welcome email sent.`);
                setOpen(false);
                router.refresh();
              })
            }
          >
            {pending ? "Saving…" : "Add and send welcome email"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AgentActiveToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await setAgentActive(id, !active);
          if (!res.ok) return void toast.error(res.error);
          router.refresh();
        })
      }
    >
      {active ? "Pause" : "Turn back on"}
    </Button>
  );
}

/** Re-sends the welcome email with a fresh set-up link. */
export function ResendLoginButton({ profileId, name }: { profileId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await resendLoginEmail(profileId);
          if (r.ok) toast.success(`Login email sent to ${name}`);
          else toast.error(r.error);
        })
      }
    >
      {pending ? "Sending…" : "Send login email"}
    </Button>
  );
}
