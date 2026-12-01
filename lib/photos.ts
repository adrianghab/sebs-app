import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Signed URLs (1 hour) for photos the current user is allowed to see. */
export async function signPhotos<T extends { id: string; kind: string; storage_path: string }>(photos: T[]) {
  if (!photos.length) return [];
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("job-photos")
    .createSignedUrls(
      photos.map((p) => p.storage_path),
      3600,
    );
  const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return photos.map((p) => ({ id: p.id, kind: p.kind, url: byPath.get(p.storage_path) ?? null }));
}
