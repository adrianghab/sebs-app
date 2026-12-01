import { firstName } from "@/lib/format";

/** "Welcome, Seb" band in the website's bright green with black text. */
export function Welcome({ name, children }: { name: string | null | undefined; children?: React.ReactNode }) {
  return (
    <section className="mb-5 rounded-lg bg-brand-bright px-4 py-4 text-ink md:px-6">
      <h1 className="text-2xl">Welcome, {firstName(name)}</h1>
      {children ? <div className="mt-1 text-sm font-medium">{children}</div> : null}
    </section>
  );
}
