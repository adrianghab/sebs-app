/* eslint-disable @next/next/no-img-element -- signed storage URLs, sized by CSS */
type Photo = { id: string; kind: string; url: string | null };

export function PhotoGrid({ photos, empty }: { photos: Photo[]; empty: string }) {
  if (!photos.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {photos.map((p) => (
        <li key={p.id} className="relative aspect-square overflow-hidden rounded-md border bg-secondary">
          {p.url ? (
            <a href={p.url} target="_blank" rel="noreferrer">
              <img src={p.url} alt={`${p.kind} photo`} className="size-full object-cover" loading="lazy" />
            </a>
          ) : null}
          <span className="absolute bottom-1 left-1 rounded bg-ink/70 px-1.5 text-[10px] font-semibold uppercase text-surface">
            {p.kind}
          </span>
        </li>
      ))}
    </ul>
  );
}
