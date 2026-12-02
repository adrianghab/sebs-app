"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkXeroPayments } from "../actions";

export function XeroCheckButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await checkXeroPayments();
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.data!.paid ? `${res.data!.paid} job${res.data!.paid === 1 ? "" : "s"} marked paid` : `Checked ${res.data!.checked} invoice${res.data!.checked === 1 ? "" : "s"}. Nothing new paid.`);
          router.refresh();
        })
      }
    >
      <RefreshCw className="size-4" /> Check Xero for payments
    </Button>
  );
}
