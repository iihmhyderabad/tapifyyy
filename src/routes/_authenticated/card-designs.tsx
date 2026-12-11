import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Copy, Download, Edit, ExternalLink, LogOut, Printer, Plus, Power, SlidersHorizontal, X } from "lucide-react";
import { toPng } from "html-to-image";
import { zipSync } from "fflate";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DesignCard } from "@/components/design-card";
import NeonLogo from "@/components/NeonLogo";
import PixelCard from "@/components/PixelCard";
import { CardExportControls } from "@/components/card-export-controls";
import { BulkCardDownloadModal } from "@/components/bulk-card-download-modal";
import { designRecordsQueryOptions } from "@/data/card-design-queries";
import { type QrRecord, statusOf } from "@/data/qr-queries";
import { cardDesigns, designCodes, DESIGN_CARD_COUNT, type CardDesign } from "@/lib/card-designs";
import { copyToClipboard, downloadDataUrl, permanentUrl, sanitizeDestination, validateDestinationUrl } from "@/lib/qr";
import { formatSocialSummary, normalizeSocialUrl, parseSocialLinks, serializeSocialLinks } from "@/lib/social-links";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/card-designs")({
  head: () => ({ meta: [
    { title: "Card Designs — Dynamic QR Manager" },
    { name: "description", content: "Separate Google Review, Instagram, and All-in-One Socials NFC cards with editable dynamic QR links and 4×4 inch printing." },
    { property: "og:title", content: "Card Designs — Dynamic QR Manager" },
    { property: "og:description", content: "Manage and print separate Google Review, Instagram, and All-in-One Socials NFC card collections." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(designRecordsQueryOptions("google")),
      context.queryClient.ensureQueryData(designRecordsQueryOptions("instagram")),
      context.queryClient.ensureQueryData(designRecordsQueryOptions("social")),
    ]);
  },
  component: CardDesignsPage,
});

function CardDesignsPage() {
  const navigate = useNavigate();
  const [design, setDesign] = useState<CardDesign>("google");
  const [busy, setBusy] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [editing, setEditing] = useState<QrRecord | null>(null);
  const [url, setUrl] = useState("");
  const [googleUrl, setGoogleUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { data: records } = useSuspenseQuery(designRecordsQueryOptions(design));
  const queryClient = useQueryClient();
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["card-designs"] });

  async function generate() {
    setBusy(true);
    try {
      const { error } = await supabase.from("qr_records").upsert(designCodes(design).map((qr_code) => ({ qr_code, client_name: cardDesigns[design].name, is_active: true })), { onConflict: "qr_code", ignoreDuplicates: true });
      if (error) throw error;
      await refresh(); toast.success(`${DESIGN_CARD_COUNT} unique cards ready`);
    } catch { toast.error("Could not generate cards. Please try again."); } finally { setBusy(false); }
  }

  async function png(record: QrRecord) {
    const el = refs.current[record.qr_code];
    if (!el) throw new Error("Card unavailable");
    const target = (el.firstElementChild instanceof HTMLElement ? el.firstElementChild : el);
    await document.fonts.ready;
    await Promise.all(Array.from(target.querySelectorAll("img"), (img) => img.decode().catch(() => {})));
    return toPng(target, { width: 384, height: 384, pixelRatio: 3.125, backgroundColor: "#ffffff" });
  }

  async function download(record?: QrRecord) {
    setBusy(true);
    try {
      if (record) downloadDataUrl(await png(record), `${record.qr_code}-4x4.png`);
      else {
        const files: Record<string, Uint8Array> = {};
        for (const row of records) {
          const data = await png(row);
          files[`${row.qr_code}-4x4.png`] = Uint8Array.from(atob(data.split(",")[1] ?? ""), (c) => c.charCodeAt(0));
        }
        const blob = new Blob([zipSync(files) as BlobPart], { type: "application/zip" });
        const link = URL.createObjectURL(blob);
        downloadDataUrl(link, `${design}-nfc-cards.zip`);
        setTimeout(() => URL.revokeObjectURL(link), 1000);
      }
      toast.success("Cards downloaded");
    } catch { toast.error("Could not download cards. Please try again."); } finally { setBusy(false); }
  }

  async function save(event: FormEvent) {
    event.preventDefault(); if (!editing) return;
    let nextDestination: string | null = null;
    if (design === "social") {
      const gRes = normalizeSocialUrl("google", googleUrl);
      if (!gRes.ok) { setError(gRes.error); return; }
      const iRes = normalizeSocialUrl("instagram", instagramUrl);
      if (!iRes.ok) { setError(iRes.error); return; }
      const wRes = normalizeSocialUrl("whatsapp", whatsappUrl);
      if (!wRes.ok) { setError(wRes.error); return; }
      nextDestination = serializeSocialLinks({
        google: gRes.value ?? undefined,
        instagram: iRes.value ?? undefined,
        whatsapp: wRes.value ?? undefined,
      });
    } else {
      const invalid = validateDestinationUrl(url);
      if (invalid) { setError(invalid); return; }
      nextDestination = sanitizeDestination(url);
    }
    setBusy(true);
    const { data, error } = await supabase
      .from("qr_records")
      .update({ destination_url: nextDestination, client_name: name.trim() || cardDesigns[design].name })
      .eq("id", editing.id)
      .select("*")
      .maybeSingle();
    setBusy(false);
    if (error || !data) { setError(error?.message || "Could not save the card. Check database permissions."); return; }
    setEditing(null); await refresh(); toast.success("Card updated");
  }

  async function toggle(record: QrRecord) {
    const { data, error } = await supabase
      .from("qr_records")
      .update({ is_active: !record.is_active })
      .eq("id", record.id)
      .select("*")
      .maybeSingle();
    if (error || !data) toast.error(error?.message || "Could not update card status."); else await refresh();
  }

  async function handleCopyNfc(record: QrRecord) {
    const link = permanentUrl(record.qr_code);
    const ok = await copyToClipboard(link);
    if (ok) toast.success(`NFC link copied — ${record.qr_code}`);
    else toast.error("Could not copy NFC link — copy it manually.");
  }

  async function handleLogout() {
    try {
      await supabase.auth.signOut();
      toast.success("Signed out successfully");
      navigate({ to: "/login" });
    } catch {
      navigate({ to: "/login" });
    }
  }

  return <div className="min-h-screen bg-background card-designs-page">
    <header className="no-print border-b border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <span className="font-display text-lg font-bold">Dynamic QR Manager</span>
        <nav className="flex flex-wrap items-center gap-1">
          <Link to="/dashboard" className="btn-ghost">Dashboard</Link>
          <Link to="/print" className="btn-ghost">Print cards</Link>
          <Link to="/card-designs" className="btn-ghost text-foreground">Card Designs</Link>
          <button
            type="button"
            onClick={handleLogout}
            className="btn-ghost text-muted-foreground hover:text-destructive flex items-center gap-1.5"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="no-print font-display text-3xl font-bold">Card Designs</h1>
      <div className="no-print mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Card design">
        {(Object.keys(cardDesigns) as CardDesign[]).map((key) => <Button key={key} role="tab" aria-selected={key === design} className={key === design ? "btn-gold" : "btn-outline"} onClick={() => setDesign(key)}>{cardDesigns[key].name}</Button>)}
      </div>
      <div className="no-print my-6 flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="font-display text-xl font-bold">{cardDesigns[design].name}</h2><p className="mt-1 text-sm text-muted-foreground">{records.length} cards · Front Side · NFC Print Ready</p></div>
        <div className="flex flex-wrap gap-2">
          {records.length < DESIGN_CARD_COUNT && <Button className="btn-gold" disabled={busy} onClick={generate}><Plus />Generate {DESIGN_CARD_COUNT} cards</Button>}
          <Button className="btn-outline flex items-center gap-1.5" disabled={!records.length} onClick={() => setBulkModalOpen(true)}>
            <SlidersHorizontal className="h-4 w-4" />Bulk / Range Download
          </Button>
          <Button className="btn-gold" disabled={!records.length} onClick={() => window.print()}><Printer />Print {design === "google" ? "Google" : design === "instagram" ? "Instagram" : "Socials"} cards</Button>
        </div>
      </div>
      <div className="designs-grid grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
        {records.map((record) => <div key={record.id} className="design-print-slot min-w-0">
          <PixelCard
            theme="light"
            trigger="hover"
            intro={false}
            fade={0.7}
            opacity={0.35}
            spotlight={0.5}
            glow={0.5}
            radius={18}
            style={{ width: "100%", height: "auto", padding: "12px" }}
          >
            <div className="design-preview"><div ref={(el) => { refs.current[record.qr_code] = el; }}><DesignCard design={design} code={record.qr_code} url={permanentUrl(record.qr_code)} /></div></div>
          </PixelCard>
          <div className="no-print mt-3"><div className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-bold">{record.qr_code}</span><span className="text-xs text-muted-foreground">{statusOf(record) === "awaiting" ? "Awaiting link" : record.is_active ? "Active" : "Inactive"} · {record.scan_count} scans</span></div>
            <p className="mt-1 truncate text-sm text-muted-foreground" title={record.destination_url ?? undefined}>
              {design === "social" ? (formatSocialSummary(record.destination_url) || record.client_name) : (record.destination_url || record.client_name)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Last scanned: {record.last_scanned_at ? new Date(record.last_scanned_at).toLocaleString() : "Never"}</p>
            <div className="mt-2.5 rounded-lg border border-border bg-secondary/50 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">NFC / Permanent Link</span>
                <a
                  href={permanentUrl(record.qr_code)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-gold-deep hover:underline"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  readOnly
                  aria-label={`NFC link for ${record.qr_code}`}
                  className="field-input h-8 flex-1 bg-card px-2 py-1 font-mono text-[11px]"
                  value={permanentUrl(record.qr_code)}
                  onFocus={(e) => e.target.select()}
                />
                <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 px-2.5 text-xs" onClick={() => handleCopyNfc(record)}>
                  <Copy className="h-3.5 w-3.5" />Copy NFC
                </Button>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => {
              setEditing(record);
              setName(record.client_name);
              if (design === "social") {
                const parsed = parseSocialLinks(record.destination_url);
                setGoogleUrl(parsed.google ?? "");
                setInstagramUrl(parsed.instagram ?? "");
                setWhatsappUrl(parsed.whatsapp ?? "");
              } else {
                setUrl(record.destination_url ?? "");
              }
              setError(null);
            }}><Edit />Edit</Button><Button variant="outline" size="sm" disabled={busy} onClick={() => download(record)}><Download />PNG</Button><Button variant="outline" size="icon" title={record.is_active ? "Disable card" : "Enable card"} aria-label={`${record.is_active ? "Disable" : "Enable"} ${record.qr_code}`} onClick={() => toggle(record)}><Power /></Button></div>
             <div className="mt-4"><CardExportControls code={record.qr_code} getCard={() => {
               const card = refs.current[record.qr_code]?.firstElementChild;
               return card instanceof HTMLElement ? card : null;
             }} /></div>
          </div>
        </div>)}
      </div>
    </main>
    <footer className="no-print mt-16 border-t border-border/80 bg-card/50 py-6 text-center text-xs text-muted-foreground">
      <div className="mb-3 flex items-center justify-center gap-2">
        <span>Powered by</span>
        <a
          href="https://tapifyyywebsite.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Powered by TAPIFYYY"
          className="inline-flex items-center rounded-lg bg-[#0a0a0c] px-2 py-1 shadow-sm transition-transform hover:scale-105"
          style={{ width: "124px", height: "32px" }}
        >
          <NeonLogo
            text="TAPIFYYY"
            colors={["#ffc9f4", "#ea6fe0", "#d351b6", "#a6f3fa", "#6fd6f7", "#5aaef0", "#2b4bb8", "#121646"]}
            baseColor="#a855f7"
            heat={0.5}
            radius={1.5}
            softness={0.25}
            swell={0.1}
            idle="drift"
            speed={2}
            fontWeight={700}
            scale={0.85}
          />
        </a>
      </div>
      <p>
        Dynamic QR Manager · Made by{" "}
        <a
          href="https://naveen-kr.netlify.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-gold hover:underline transition-colors"
        >
          Naveen Kumar
        </a>
      </p>
    </footer>
    {editing && <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="edit-card-title" className="w-full max-w-md rounded-lg border border-border bg-card p-6"><div className="mb-4 flex items-center justify-between"><h2 id="edit-card-title" className="font-display text-lg font-bold">Edit {editing.qr_code}</h2><Button variant="ghost" size="icon" aria-label="Close" onClick={() => setEditing(null)}><X /></Button></div><div className="mb-4 rounded-lg border border-border bg-secondary/50 p-2.5"><label className="field-label text-xs" htmlFor="design-nfc-link">NFC / Permanent Link</label><div className="flex items-center gap-1.5"><input id="design-nfc-link" readOnly className="field-input h-9 flex-1 bg-card font-mono text-xs" value={permanentUrl(editing.qr_code)} onFocus={(e) => e.target.select()} /><Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={() => handleCopyNfc(editing)}><Copy className="h-3.5 w-3.5" />Copy</Button></div></div><form onSubmit={save}><label className="field-label" htmlFor="design-name">Client / business</label><input id="design-name" className="field-input mb-4" value={name} onChange={(e) => setName(e.target.value)} />{design === "social" ? (
      <div className="space-y-3">
        <div>
          <label className="field-label" htmlFor="social-google-url">1. Google Review URL</label>
          <input id="social-google-url" className="field-input" value={googleUrl} onChange={(e) => setGoogleUrl(e.target.value)} placeholder="https://g.page/r/..." />
        </div>
        <div>
          <label className="field-label" htmlFor="social-instagram-url">2. Instagram URL or @username</label>
          <input id="social-instagram-url" className="field-input" value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="https://instagram.com/... or @handle" />
        </div>
        <div>
          <label className="field-label" htmlFor="social-whatsapp-url">3. WhatsApp URL or number</label>
          <input id="social-whatsapp-url" className="field-input" value={whatsappUrl} onChange={(e) => setWhatsappUrl(e.target.value)} placeholder="https://wa.me/... or +919876543210" />
        </div>
      </div>
    ) : (
      <>
        <label className="field-label" htmlFor="design-url">Destination URL</label>
        <input id="design-url" className="field-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
      </>
    )}{error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}<Button type="submit" className="btn-gold mt-5" disabled={busy}>Save changes</Button></form></section></div>}
    <BulkCardDownloadModal
      open={bulkModalOpen}
      onClose={() => setBulkModalOpen(false)}
      title={cardDesigns[design].name}
      records={records}
      cardType={design === "instagram" ? "instagram-design" : design === "social" ? "social-design" : "google-design"}
      getCardElement={(rec) => refs.current[rec.qr_code] ?? null}
    />
  </div>;
}