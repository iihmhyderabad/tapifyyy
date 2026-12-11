import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { isSocialDesignCode } from "@/lib/card-designs";
import { hasSocialLinks } from "@/lib/social-links";

export type QrRecord = Database["public"]["Tables"]["qr_records"]["Row"];

export const qrRecordsQueryOptions = queryOptions({
  queryKey: ["qr-records"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("qr_records")
      .select("*")
      .not("qr_code", "like", "CD-GOOGLE-%")
      .not("qr_code", "like", "CD-INSTAGRAM-%")
      .not("qr_code", "like", "CD-SOCIAL-%")
      .order("qr_code");
    if (error) throw error;
    return data as QrRecord[];
  },
  refetchOnWindowFocus: true,
  refetchInterval: 10_000,
  refetchIntervalInBackground: false,
});

export type QrStatus = "active" | "inactive" | "awaiting";

export function statusOf(record: QrRecord): QrStatus {
  const configured = isSocialDesignCode(record.qr_code)
    ? hasSocialLinks(record.destination_url)
    : Boolean(record.destination_url?.trim());
  if (!configured) return "awaiting";
  return record.is_active ? "active" : "inactive";
}
