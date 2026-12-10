import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { QrRecord } from "@/data/qr-queries";
import { applyRealtimeQrChange } from "@/hooks/use-qr-realtime";

function makeRecord(overrides: Partial<QrRecord>): QrRecord {
  return {
    id: "id-1",
    qr_code: "GREV-001",
    client_name: "Client 001",
    destination_url: null,
    is_active: true,
    created_at: "2026-11-16T00:00:00Z",
    updated_at: "2026-11-16T00:00:00Z",
    scan_count: 0,
    last_scanned_at: null,
    ...overrides,
  };
}

describe("Realtime QR cache synchronization", () => {
  it("updates destination_url, scan_count, and last_scanned_at in qr-records cache on UPDATE", () => {
    const queryClient = new QueryClient();
    const initial = makeRecord({ id: "u1", qr_code: "GREV-017" });
    queryClient.setQueryData(["qr-records"], [initial]);

    const updated = makeRecord({
      id: "u1",
      qr_code: "GREV-017",
      destination_url: "https://g.page/r/test",
      scan_count: 3,
      last_scanned_at: "2026-12-10T10:00:00Z",
      updated_at: "2026-12-10T10:00:00Z",
    });

    applyRealtimeQrChange(queryClient, { eventType: "UPDATE", new: updated, old: {} });

    const cached = queryClient.getQueryData<QrRecord[]>(["qr-records"]);
    expect(cached).toHaveLength(1);
    expect(cached?.[0]).toEqual(updated);
  });

  it("routes Card Designs updates to the matching design cache without polluting qr-records", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["qr-records"], [makeRecord({ id: "g1", qr_code: "GREV-001" })]);
    queryClient.setQueryData(["card-designs", "google"], [
      makeRecord({ id: "cg1", qr_code: "CD-GOOGLE-021", client_name: "Google Review NFC Card" }),
    ]);

    const updated = makeRecord({
      id: "cg1",
      qr_code: "CD-GOOGLE-021",
      client_name: "Google Review NFC Card",
      destination_url: "https://example.com/review",
      scan_count: 18,
      last_scanned_at: "2026-12-10T11:00:00Z",
    });

    applyRealtimeQrChange(queryClient, { eventType: "UPDATE", new: updated, old: {} });

    expect(queryClient.getQueryData<QrRecord[]>(["card-designs", "google"])?.[0]).toEqual(updated);
    expect(queryClient.getQueryData<QrRecord[]>(["qr-records"])).toHaveLength(1);
  });

  it("removes deleted records from matching caches on DELETE", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["qr-records"], [makeRecord({ id: "u1", qr_code: "GREV-001" })]);

    applyRealtimeQrChange(queryClient, { eventType: "DELETE", new: {}, old: { id: "u1" } });

    expect(queryClient.getQueryData<QrRecord[]>(["qr-records"])).toEqual([]);
  });
});
