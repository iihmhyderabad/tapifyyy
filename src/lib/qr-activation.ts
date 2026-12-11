import { z } from "zod";
import { SOCIALS_EFFECTS_SCRIPT } from "./react-bits-inline";
import type { SocialLinks } from "./social-links";

export const activationLinkSchema = z.string().trim().min(1, "Add your link to activate this card.")
  .max(4096, "This link is too long.")
  .url("Enter a valid URL starting with https:// or http://.")
  .refine((value) => {
    try {
      const url = new URL(value);
      return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Use an http:// or https:// website link without login details.");

export function verifyActivationPasskey(provided: unknown, expected: string): boolean {
  if (typeof provided !== "string" || !expected) return false;
  const encoder = new TextEncoder();
  const a = encoder.encode(provided.trim());
  const b = encoder.encode(expected.trim());
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export function scanState(record: { destination_url: string | null; is_active: boolean }) {
  if (!record.destination_url?.trim()) return "activation";
  return record.is_active ? "redirect" : "inactive";
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export function activationPage(qrCode: string, stylesheet: string, error = "", value = "", status = 200) {
  const title = `Activate ${qrCode} — Dynamic QR Manager`;
  const description = "Activate your QR/NFC card with your Google Review or website link.";
  return new Response(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${description}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website"><meta name="twitter:card" content="summary">
<meta name="robots" content="noindex">
<link rel="stylesheet" href="${escapeHtml(stylesheet)}">
</head><body>
<main class="flex min-h-svh items-center justify-center bg-background px-5 py-10">
<div class="w-full max-w-sm">
<div class="mb-6 text-gold-deep" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM19 15h2v6h-6v-2"/></svg></div>
<h1 class="font-display text-3xl font-bold text-foreground">Activate Your QR</h1>
<p class="mt-3 text-sm text-muted-foreground">Card/QR ID</p>
<p class="mt-1 break-all text-lg font-semibold text-foreground">${escapeHtml(qrCode)}</p>
<form method="post" action="/r/${encodeURIComponent(qrCode)}" class="mt-8">
<label for="destination" class="field-label">Add Your Link</label>
<input id="destination" name="destination" type="url" required maxlength="4096" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck="false" placeholder="https://g.page/r/your-review-link" value="${escapeHtml(value)}" class="field-input min-h-12 text-base" aria-describedby="link-hint${error ? " link-error" : ""}" ${error ? 'aria-invalid="true"' : ""}>
<p id="link-hint" class="mt-2 text-sm text-muted-foreground">Paste any Google Review or website URL.</p>
<div class="mt-4">
<label for="passkey" class="field-label">Owner Passkey</label>
<input id="passkey" name="passkey" type="password" required maxlength="128" inputmode="numeric" autocomplete="one-time-code" placeholder="Enter owner passkey" class="field-input min-h-12 text-base" aria-describedby="passkey-hint${error ? " link-error" : ""}" ${error ? 'aria-invalid="true"' : ""}>
<p id="passkey-hint" class="mt-2 text-xs text-muted-foreground">Only the main owner can activate this card with the passkey.</p>
</div>
${error ? `<p id="link-error" role="alert" class="mt-3 text-sm text-destructive">${escapeHtml(error)}</p>` : ""}
<button type="submit" class="btn-gold mt-6 min-h-12 w-full text-base">Activate QR</button>
</form>
</div></main>
</body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" } });
}

export interface SocialActivationValues {
  clientName?: string;
  googleUrl?: string;
  instagramUrl?: string;
  whatsappUrl?: string;
}

export function socialActivationPage(
  qrCode: string,
  stylesheet: string,
  error = "",
  values: SocialActivationValues = {},
  status = 200,
) {
  const title = `Activate ${qrCode} — All-in-One Socials`;
  const description = "Activate your 3-in-1 Socials NFC card with Google Review, Instagram, and WhatsApp links.";
  return new Response(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${description}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website"><meta name="twitter:card" content="summary">
<meta name="robots" content="noindex">
<link rel="stylesheet" href="${escapeHtml(stylesheet)}">
</head><body>
<main class="flex min-h-svh items-center justify-center bg-background px-5 py-10">
<div class="w-full max-w-sm">
<div class="mb-5 text-gold-deep" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM19 15h2v6h-6v-2"/></svg></div>
<h1 class="font-display text-3xl font-bold text-foreground">Activate Socials Card</h1>
<p class="mt-2 text-sm text-muted-foreground">Card/QR ID: <span class="font-mono font-semibold text-foreground">${escapeHtml(qrCode)}</span></p>
<form method="post" action="/r/${encodeURIComponent(qrCode)}" class="mt-6 space-y-4">
<div>
<label for="clientName" class="field-label">Business / Brand Name (optional)</label>
<input id="clientName" name="clientName" type="text" maxlength="120" placeholder="e.g. Bella Italia" value="${escapeHtml(values.clientName ?? "")}" class="field-input min-h-11 text-base">
</div>
<div>
<label for="googleUrl" class="field-label">1. Google Review Link</label>
<input id="googleUrl" name="googleUrl" type="url" maxlength="4096" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://g.page/r/your-review-link" value="${escapeHtml(values.googleUrl ?? "")}" class="field-input min-h-11 text-base">
</div>
<div>
<label for="instagramUrl" class="field-label">2. Instagram Link or @username</label>
<input id="instagramUrl" name="instagramUrl" type="text" maxlength="4096" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://instagram.com/yourhandle or @handle" value="${escapeHtml(values.instagramUrl ?? "")}" class="field-input min-h-11 text-base">
</div>
<div>
<label for="whatsappUrl" class="field-label">3. WhatsApp Link or Number</label>
<input id="whatsappUrl" name="whatsappUrl" type="text" maxlength="4096" autocapitalize="none" spellcheck="false" placeholder="https://wa.me/919876543210 or +919876543210" value="${escapeHtml(values.whatsappUrl ?? "")}" class="field-input min-h-11 text-base">
</div>
<div>
<label for="passkey" class="field-label">Owner Passkey</label>
<input id="passkey" name="passkey" type="password" required maxlength="128" inputmode="numeric" autocomplete="one-time-code" placeholder="Enter owner passkey" class="field-input min-h-11 text-base" ${error ? 'aria-invalid="true"' : ""}>
<p class="mt-1.5 text-xs text-muted-foreground">Only the main owner can activate this card with the passkey.</p>
</div>
${error ? `<p id="link-error" role="alert" class="text-sm text-destructive">${escapeHtml(error)}</p>` : ""}
<button type="submit" class="btn-gold mt-2 min-h-12 w-full text-base">Activate All-in-One Card</button>
</form>
</div></main>
</body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" } });
}

export function socialsLandingPage(qrCode: string, clientName: string, links: SocialLinks) {
  const customTitle = clientName.trim();
  const heading =
    customTitle && customTitle !== "All-in-One Socials NFC Card"
      ? customTitle
      : "Leave Us An Interaction";
  const title = `${heading} — Tapifyyy Socials`;

  const googleItem = links.google
    ? `<a class="social-btn social-google" href="${escapeHtml(links.google)}" rel="noopener noreferrer">
        <span class="icon-wrap icon-google" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24"><path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.6 2.8C6.1 7.2 8.8 5 12 5z"/><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/><path fill="#FBBC05" d="M5.2 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.1 0 10 0 12s.6 3.9 1.6 5.6l3.6-2.8z"/><path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.2 0-5.9-2.2-6.8-5.2l-3.6 2.8C3.5 20.4 7.4 23 12 23z"/></svg>
        </span>
        <span class="label-group">
          <span class="btn-title">1. Google Review</span>
          <span class="btn-sub">Rate &amp; share your experience</span>
        </span>
        <span class="arrow" aria-hidden="true">→</span>
      </a>`
    : "";

  const instagramItem = links.instagram
    ? `<a class="social-btn social-instagram" href="${escapeHtml(links.instagram)}" rel="noopener noreferrer">
        <span class="icon-wrap icon-instagram" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="6" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4.5" stroke="#fff" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="#fff"/></svg>
        </span>
        <span class="label-group">
          <span class="btn-title">2. Instagram</span>
          <span class="btn-sub">Like, share &amp; follow us</span>
        </span>
        <span class="arrow" aria-hidden="true">→</span>
      </a>`
    : "";

  const whatsappItem = links.whatsapp
    ? `<a class="social-btn social-whatsapp" href="${escapeHtml(links.whatsapp)}" rel="noopener noreferrer">
        <span class="icon-wrap icon-whatsapp" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.7 14.2c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.5-.2-1.1-.4-1.9-.7-3.3-1.4-5.4-4.7-5.6-4.9-.2-.2-1.3-1.8-1.3-3.4s.8-2.4 1.1-2.7c.3-.3.6-.4.9-.4h.6c.2 0 .5-.1.7.5.3.6.9 2.2 1 2.4.1.2.1.4 0 .6-.1.2-.2.4-.4.6-.2.2-.3.4-.5.5-.2.2-.3.4-.1.7.2.3.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.9 1.8.3.1.5.1.7-.1.2-.2.9-1 1.1-1.4.2-.4.5-.3.8-.2.3.1 2 .9 2.3 1.1.3.2.6.2.7.4.1.2.1.9-.1 1.6z"/></svg>
        </span>
        <span class="label-group">
          <span class="btn-title">3. WhatsApp</span>
          <span class="btn-sub">Chat &amp; connect directly</span>
        </span>
        <span class="arrow" aria-hidden="true">→</span>
      </a>`
    : "";

  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="robots" content="noindex">
<style>
  * { box-sizing: border-box; margin: 0; }
  body {
    min-height: 100svh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: #0b0a10;
    color: #ffffff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  }
  .pixel-card.shell {
    position: relative;
    width: 100%;
    max-width: 420px;
    border-radius: 26px;
    overflow: hidden;
    background: linear-gradient(180deg, #17151c 0%, #0f0e13 100%);
    box-shadow: 0 28px 60px -24px rgba(0, 0, 0, 0.9), 0 8px 20px -10px rgba(0, 0, 0, 0.65);
    isolation: isolate;
  }
  .pixel-card.shell::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    pointer-events: none;
  }
  .pixel-card-canvas {
    position: absolute;
    inset: 0;
    z-index: 0;
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .card-inner {
    position: relative;
    z-index: 1;
  }
  .hero {
    background: rgba(10, 10, 12, 0.72);
    backdrop-filter: blur(8px);
    color: #ffffff;
    padding: 32px 24px 26px;
    text-align: center;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .hero-badge {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    font-size: 11px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #e5e5e5;
    margin-bottom: 12px;
  }
  .hero h1 {
    font-size: 24px;
    line-height: 1.25;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .hero p {
    margin-top: 8px;
    font-size: 14px;
    color: #c7c7c7;
  }
  .links {
    padding: 22px 20px 24px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .social-btn {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    background: rgba(255, 255, 255, 0.96);
    color: #111111;
    text-decoration: none;
    box-shadow: 0 8px 20px -12px rgba(0, 0, 0, 0.65);
    transition: transform 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;
  }
  .social-btn:hover, .social-btn:active {
    transform: translateY(-1px);
    background: #ffffff;
    box-shadow: 0 14px 28px -14px rgba(168, 85, 247, 0.45);
  }
  .icon-wrap {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .icon-google {
    background: #ffffff;
    border: 1px solid #e5e7eb;
  }
  .icon-instagram {
    background: linear-gradient(135deg, #f58529 0%, #dd2a7b 52%, #8134af 100%);
  }
  .icon-whatsapp {
    background: #25d366;
  }
  .label-group {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }
  .btn-title {
    font-size: 16px;
    font-weight: 700;
    color: #111111;
  }
  .btn-sub {
    font-size: 12.5px;
    color: #555555;
    margin-top: 2px;
  }
  .arrow {
    font-size: 18px;
    font-weight: 600;
    color: #777777;
  }
  .footer {
    background: rgba(10, 10, 12, 0.85);
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    padding: 14px 20px 18px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-size: 11px;
    color: #a1a1aa;
  }
  .tapifyyy-link {
    display: inline-flex;
    align-items: center;
    text-decoration: none;
    border-radius: 8px;
    padding: 2px 4px;
    transition: transform 0.14s ease;
  }
  .tapifyyy-link:hover {
    transform: scale(1.03);
  }
  .neon-logo-container {
    position: relative;
    width: 112px;
    height: 28px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  .neon-logo-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .neon-fallback {
    position: relative;
    z-index: 1;
    font-weight: 800;
    font-size: 12px;
    letter-spacing: 0.1em;
    color: #e9d5ff;
  }
  .neon-sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }
  .card-code-pill {
    color: #71717a;
  }
</style>
</head><body>
<div id="socials-pixel-card" class="pixel-card shell">
  <canvas id="socials-pixel-canvas" class="pixel-card-canvas" aria-hidden="true"></canvas>
  <div class="card-inner">
    <header class="hero">
      <span class="hero-badge">Like • Review • Chat</span>
      <h1>${escapeHtml(heading)}</h1>
      <p>Choose an option below to connect with us</p>
    </header>
    <main class="links">
      ${googleItem}
      ${instagramItem}
      ${whatsappItem}
    </main>
    <footer class="footer">
      <span>Powered by</span>
      <a class="tapifyyy-link" href="https://tapifyyywebsite.vercel.app/" target="_blank" rel="noopener noreferrer" aria-label="Powered by TAPIFYYY">
        <span id="tapifyyy-neon" class="neon-logo-container">
          <canvas id="tapifyyy-neon-canvas" class="neon-logo-canvas" aria-hidden="true"></canvas>
          <span class="neon-fallback">TAPIFYYY</span>
        </span>
      </a>
      <span class="card-code-pill">· ${escapeHtml(qrCode)}</span>
    </footer>
  </div>
</div>
<script>${SOCIALS_EFFECTS_SCRIPT}</script>
</body></html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}