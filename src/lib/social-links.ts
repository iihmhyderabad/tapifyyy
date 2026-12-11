export type SocialChannel = "google" | "instagram" | "whatsapp";

export interface SocialLinks {
  google?: string;
  instagram?: string;
  whatsapp?: string;
}

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:"]);

function isSafeHttpUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol) || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates and normalizes a social destination input.
 * - Empty input returns { ok: true, value: null } (optional individual channel).
 * - Instagram also accepts "@username" and expands it to https://www.instagram.com/username.
 * - WhatsApp also accepts a phone number (7–15 digits, optional leading "+") and converts it to https://wa.me/<digits>.
 */
export function normalizeSocialUrl(
  channel: SocialChannel,
  raw: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };

  if (channel === "instagram" && /^@[a-zA-Z0-9._]{1,30}$/.test(trimmed)) {
    return { ok: true, value: `https://www.instagram.com/${trimmed.slice(1)}` };
  }

  if (channel === "whatsapp" && /^\+?[\d\s().-]{7,20}$/.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15) {
      return { ok: true, value: `https://wa.me/${digits}` };
    }
  }

  const safe = isSafeHttpUrl(trimmed);
  if (!safe) {
    const label =
      channel === "google"
        ? "Google Review link"
        : channel === "instagram"
          ? "Instagram link or @username"
          : "WhatsApp link or phone number";
    return {
      ok: false,
      error: `Enter a valid ${label} starting with https:// or http://.`,
    };
  }
  return { ok: true, value: safe };
}

export function parseSocialLinks(destinationUrl: string | null | undefined): SocialLinks {
  const trimmed = destinationUrl?.trim();
  if (!trimmed) return {};

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const links: SocialLinks = {};
      for (const key of ["google", "instagram", "whatsapp"] as const) {
        const val = parsed[key];
        if (typeof val === "string") {
          const safe = isSafeHttpUrl(val.trim());
          if (safe) links[key] = safe;
        }
      }
      return links;
    } catch {
      return {};
    }
  }

  const fallback = isSafeHttpUrl(trimmed);
  if (!fallback) return {};
  if (/instagram\.com/i.test(fallback)) return { instagram: fallback };
  if (/wa\.me|whatsapp\.com/i.test(fallback)) return { whatsapp: fallback };
  return { google: fallback };
}

export function serializeSocialLinks(links: SocialLinks): string | null {
  const clean: SocialLinks = {};
  for (const key of ["google", "instagram", "whatsapp"] as const) {
    const raw = links[key]?.trim();
    if (!raw) continue;
    const safe = isSafeHttpUrl(raw);
    if (safe) clean[key] = safe;
  }
  if (!clean.google && !clean.instagram && !clean.whatsapp) {
    return null;
  }
  return JSON.stringify({ v: 1, ...clean });
}

export function hasSocialLinks(destinationUrl: string | null | undefined): boolean {
  const links = parseSocialLinks(destinationUrl);
  return Boolean(links.google || links.instagram || links.whatsapp);
}

export function formatSocialSummary(destinationUrl: string | null | undefined): string {
  const links = parseSocialLinks(destinationUrl);
  const parts: string[] = [];
  if (links.google) parts.push("Google Review");
  if (links.instagram) parts.push("Instagram");
  if (links.whatsapp) parts.push("WhatsApp");
  return parts.join(" · ");
}
