import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { QrRecord } from "@/data/qr-queries";
import { cardDesigns, isDesignCode, type CardDesign } from "@/lib/card-designs";

function designForCode(qrCode: string): CardDesign | null {
  for (const key of Object.keys(cardDesigns) as CardDesign[]) {
    if (qrCode.startsWith(cardDesigns[key].prefix)) {
      return key;
    }
  }
  return null;
}

function upsertSortedRecord(list: QrRecord[] | undefined, record: QrRecord): QrRecord[] | undefined {
  if (!list) return list;
  const idx = list.findIndex((item) => item.id === record.id);
  if (idx >= 0) {
    const next = list.slice();
    next[idx] = record;
    return next;
  }
  return [...list, record].sort((a, b) => a.qr_code.localeCompare(b.qr_code));
}

function removeRecord(list: QrRecord[] | undefined, id: string): QrRecord[] | undefined {
  if (!list) return list;
  const next = list.filter((item) => item.id !== id);
  return next.length === list.length ? list : next;
}

/** Apply a Supabase Realtime row payload directly into matching TanStack Query caches. */
export function applyRealtimeQrChange(
  queryClient: QueryClient,
  payload: Pick<RealtimePostgresChangesPayload<QrRecord>, "eventType" | "new" | "old">,
) {
  if (payload.eventType === "DELETE") {
    const oldId = (payload.old as Partial<QrRecord> | null)?.id;
    if (!oldId) {
      queryClient.invalidateQueries({ queryKey: ["qr-records"] });
      queryClient.invalidateQueries({ queryKey: ["card-designs"] });
      return;
    }
    queryClient.setQueryData<QrRecord[]>(["qr-records"], (prev) => removeRecord(prev, oldId));
    for (const design of Object.keys(cardDesigns) as CardDesign[]) {
      queryClient.setQueryData<QrRecord[]>(["card-designs", design], (prev) => removeRecord(prev, oldId));
    }
    return;
  }

  const record = payload.new as QrRecord | null;
  if (!record?.id || !record?.qr_code) {
    queryClient.invalidateQueries({ queryKey: ["qr-records"] });
    queryClient.invalidateQueries({ queryKey: ["card-designs"] });
    return;
  }

  const design = designForCode(record.qr_code);
  if (design) {
    queryClient.setQueryData<QrRecord[]>(["card-designs", design], (prev) => upsertSortedRecord(prev, record));
    return;
  }

  if (!isDesignCode(record.qr_code)) {
    queryClient.setQueryData<QrRecord[]>(["qr-records"], (prev) => upsertSortedRecord(prev, record));
  }
}

/** Subscribe to live postgres_changes events on public.qr_records while mounted and enabled. */
export function useQrRecordsRealtime(enabled = true) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const channel = supabase
      .channel("qr-records-realtime")
      .on<QrRecord>(
        "postgres_changes",
        { event: "*", schema: "public", table: "qr_records" },
        (payload) => {
          applyRealtimeQrChange(queryClient, payload);
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          queryClient.invalidateQueries({ queryKey: ["qr-records"] });
          queryClient.invalidateQueries({ queryKey: ["card-designs"] });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, queryClient]);
}
