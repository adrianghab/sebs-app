"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import imageCompression from "browser-image-compression";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions";

type Kind = "lead" | "before" | "after";

/**
 * Camera-first photo upload. Shrinks phone photos (~5–10 MB) to ~1600px JPEGs,
 * uploads to job-photos/{jobId}/{kind}/..., then records the row via `onUploaded`.
 */
export function PhotoUploader({
  jobId,
  kind,
  label,
  onUploaded,
  variant = "outline",
}: {
  jobId: string;
  kind: Kind;
  label: string;
  onUploaded: (path: string) => Promise<ActionResult>;
  variant?: "default" | "outline";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    const supabase = createClient();
    const list = Array.from(files);
    setBusy(list.length);
    let done = 0;
    for (const file of list) {
      try {
        const small = await imageCompression(file, {
          maxWidthOrHeight: 1600,
          maxSizeMB: 0.8,
          useWebWorker: true,
          fileType: "image/jpeg",
        });
        const path = `${jobId}/${kind}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("job-photos")
          .upload(path, small, { contentType: "image/jpeg", upsert: false });
        if (error) throw error;
        const res = await onUploaded(path);
        if (!res.ok) throw new Error(res.error);
        done++;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Upload failed");
      } finally {
        setBusy((n) => n - 1);
      }
    }
    if (done) toast.success(`${done} photo${done === 1 ? "" : "s"} added`);
    if (input.current) input.current.value = "";
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <Button type="button" variant={variant} size="lg" className="h-12" disabled={busy > 0} onClick={() => input.current?.click()}>
        {busy > 0 ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
        {busy > 0 ? `Uploading ${busy}…` : label}
      </Button>
    </>
  );
}
