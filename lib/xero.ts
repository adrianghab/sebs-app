import "server-only";
import type { InvoiceProvider } from "@/lib/invoices";

/** Placeholder until step 8 wires up xero-node. */
export const xeroProvider: InvoiceProvider = {
  name: "xero",
  async send() {
    throw new Error("Xero isn't connected yet");
  },
};
