import { firstName } from "@/lib/format";

/** Plain greeting at the top of a home screen. No coloured slab (DESIGN.md). */
export function Welcome({ name, children, action }: { name: string | null | undefined; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl leading-[30px]">Hi {firstName(name)}</h1>
        {children ? <p className="mt-0.5 text-[15px] text-charcoal">{children}</p> : null}
      </div>
      {action}
    </header>
  );
}
