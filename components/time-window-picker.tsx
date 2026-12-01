"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { selectClass } from "@/components/field";
import { SLOTS, slotToWindow, upcomingDays, type Slot } from "@/lib/time-window";

type Choice = { date: string; slot: Slot };

/** Pick up to 3 day + morning/afternoon/all-day windows. Calls onSubmit with UTC windows. */
export function TimeWindowPicker({
  submitLabel,
  pending,
  onSubmit,
}: {
  submitLabel: string;
  pending?: boolean;
  onSubmit: (windows: { starts_at: string; ends_at: string }[]) => void;
}) {
  const days = upcomingDays();
  const [choices, setChoices] = useState<Choice[]>([{ date: days[0], slot: "morning" }]);
  const update = (i: number, patch: Partial<Choice>) =>
    setChoices((c) => c.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const dupes = new Set(choices.map((c) => `${c.date}-${c.slot}`)).size !== choices.length;

  return (
    <div className="space-y-3">
      {choices.map((c, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-5 text-sm font-bold text-brand">{i + 1}</span>
          <select aria-label={`Day ${i + 1}`} className={selectClass} value={c.date} onChange={(e) => update(i, { date: e.target.value })}>
            {days.map((d) => (
              <option key={d} value={d}>
                {format(new Date(`${d}T12:00:00`), "EEE d MMM")}
              </option>
            ))}
          </select>
          <select aria-label={`Time ${i + 1}`} className={selectClass} value={c.slot} onChange={(e) => update(i, { slot: e.target.value as Slot })}>
            {(Object.keys(SLOTS) as Slot[]).map((s) => (
              <option key={s} value={s}>
                {SLOTS[s].label}
              </option>
            ))}
          </select>
          {choices.length > 1 ? (
            <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => setChoices((x) => x.filter((_, j) => j !== i))}>
              <X className="size-4" />
            </Button>
          ) : null}
        </div>
      ))}
      {choices.length < 3 ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => setChoices((x) => [...x, { date: days[Math.min(x.length * 2, days.length - 1)], slot: "morning" }])}
        >
          <Plus className="size-4" /> Add another time
        </Button>
      ) : null}
      {dupes ? <p className="text-sm text-danger">Two of these are the same time.</p> : null}
      <Button
        type="button"
        size="lg"
        className="h-12 w-full"
        disabled={pending || dupes}
        onClick={() => onSubmit(choices.map((c) => slotToWindow(c.date, c.slot)))}
      >
        {pending ? "Sending…" : submitLabel}
      </Button>
    </div>
  );
}
