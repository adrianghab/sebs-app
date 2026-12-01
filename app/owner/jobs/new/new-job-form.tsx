"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, inputClass, selectClass } from "@/components/field";
import { createJob, type NewJobInput } from "../../actions";

type Customer = { id: string; name: string; agency_name: string | null; email: string | null };
type Category = { slug: string; label: string };

export function NewJobForm({ customers, categories }: { customers: Customer[]; categories: Category[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<"existing" | "new">(customers.length ? "existing" : "new");
  const [form, setForm] = useState<NewJobInput>({
    customerId: "",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    customerType: "homeowner",
    agencyName: "",
    address: "",
    suburb: "",
    category: "",
    description: "",
  });
  const set = (k: keyof NewJobInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const payload = mode === "existing" ? { ...form, customerName: "" } : { ...form, customerId: "" };
      const res = await createJob(payload);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Job created. Add photos, then offer it to trades.");
      router.push(`/owner/jobs/${res.data!.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="space-y-3 rounded-lg border p-4">
        <legend className="px-1 font-heading text-sm font-bold">Customer</legend>
        {customers.length > 0 && (
          <div className="flex gap-2">
            <Button type="button" variant={mode === "existing" ? "default" : "outline"} size="sm" onClick={() => setMode("existing")}>
              Existing
            </Button>
            <Button type="button" variant={mode === "new" ? "default" : "outline"} size="sm" onClick={() => setMode("new")}>
              New customer
            </Button>
          </div>
        )}
        {mode === "existing" ? (
          <Field label="Customer" htmlFor="customerId">
            <select id="customerId" className={selectClass} value={form.customerId} onChange={set("customerId")} required>
              <option value="">Choose…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.agency_name ? ` (${c.agency_name})` : ""}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" htmlFor="customerName" className="sm:col-span-2">
              <Input id="customerName" className={inputClass} value={form.customerName} onChange={set("customerName")} required />
            </Field>
            <Field label="Email" htmlFor="customerEmail" hint="Needed for booking links and invoices">
              <Input id="customerEmail" type="email" inputMode="email" className={inputClass} value={form.customerEmail} onChange={set("customerEmail")} />
            </Field>
            <Field label="Mobile" htmlFor="customerPhone">
              <Input id="customerPhone" type="tel" inputMode="tel" className={inputClass} value={form.customerPhone} onChange={set("customerPhone")} />
            </Field>
            <Field label="Type" htmlFor="customerType">
              <select id="customerType" className={selectClass} value={form.customerType} onChange={set("customerType")}>
                <option value="homeowner">Homeowner</option>
                <option value="agency">Real estate agency</option>
              </select>
            </Field>
            {form.customerType === "agency" && (
              <Field label="Agency" htmlFor="agencyName">
                <Input id="agencyName" className={inputClass} placeholder="Bell Property" value={form.agencyName} onChange={set("agencyName")} />
              </Field>
            )}
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-3 rounded-lg border p-4">
        <legend className="px-1 font-heading text-sm font-bold">Job</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Address" htmlFor="address" className="sm:col-span-2">
            <Input id="address" className={inputClass} autoComplete="street-address" value={form.address} onChange={set("address")} required />
          </Field>
          <Field label="Suburb" htmlFor="suburb">
            <Input id="suburb" className={inputClass} placeholder="Manly" value={form.suburb} onChange={set("suburb")} />
          </Field>
        </div>
        <Field label="Trade" htmlFor="category">
          <select id="category" className={selectClass} value={form.category} onChange={set("category")} required>
            <option value="">Choose…</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What needs doing" htmlFor="description" hint="Trades see this, so write it for them.">
          <Textarea id="description" rows={4} className="text-base md:text-sm" value={form.description} onChange={set("description")} required />
        </Field>
      </fieldset>

      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Saving…" : "Create job"}
      </Button>
    </form>
  );
}
