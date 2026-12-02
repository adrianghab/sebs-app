"use client";

import { useRouter } from "next/navigation";
import { PhotoUploader } from "@/components/photo-uploader";
import { addAgentPhoto } from "../../actions";

export function AgentPhotos({ jobId }: { jobId: string }) {
  const router = useRouter();
  return (
    <PhotoUploader
      jobId={jobId}
      kind="lead"
      label="Add photos"
      onUploaded={async (path) => {
        const res = await addAgentPhoto(jobId, path);
        router.refresh();
        return res;
      }}
    />
  );
}
