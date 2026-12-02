"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, inputClass, selectClass } from "@/components/field";
import { submitRequest } from "../../actions";

export function RequestForm({ categories }: { categories: { slug: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [v, setV] = useState({ address: "", suburb: "", description: "", category: "", needsInspection: false });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await submitRequest(v);
          if (!res.ok) return void toast.error(res.error);
          toast.success("Sent to Seb. Add photos if you have them.");
          router.push(`/agent/jobs/${res.data!.id}`);
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Property address" htmlFor="a-address" className="sm:col-span-2">
          <Input id="a-address" className={inputClass} value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} required />
        </Field>
        <Field label="Suburb" htmlFor="a-suburb">
          <Input id="a-suburb" className={inputClass} value={v.suburb} onChange={(e) => setV({ ...v, suburb: e.target.value })} />
        </Field>
      </div>
      <Field label="Type of work (if you know)" htmlFor="a-category">
        <select id="a-category" className={selectClass} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
          <option value="">Not sure</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="What needs doing" htmlFor="a-description" hint="Include access details, tenant contact, anything urgent.">
        <Textarea id="a-description" rows={5} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} required />
      </Field>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-5 accent-[hsl(var(--brand))]" checked={v.needsInspection} onChange={(e) => setV({ ...v, needsInspection: e.target.checked })} />
        I can&apos;t take photos, please send someone to look
      </label>
      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
        {pending ? "Sending…" : "Send to Seb"}
      </Button>
    </form>
  );
}
