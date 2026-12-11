import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import NeonLogo from "@/components/NeonLogo";
import PixelCard from "@/components/PixelCard";
import { socialActivationPage, socialsLandingPage } from "@/lib/qr-activation";
import {
  formatSocialSummary,
  hasSocialLinks,
  normalizeSocialUrl,
  parseSocialLinks,
  serializeSocialLinks,
} from "@/lib/social-links";

describe("All-in-One Socials links & pages", () => {
  it("normalizes Instagram handles and WhatsApp numbers alongside full URLs", () => {
    expect(normalizeSocialUrl("google", "https://g.page/r/test")).toEqual({
      ok: true,
      value: "https://g.page/r/test",
    });
    expect(normalizeSocialUrl("instagram", "@tapifyyy_")).toEqual({
      ok: true,
      value: "https://www.instagram.com/tapifyyy_",
    });
    expect(normalizeSocialUrl("whatsapp", "+91 98765 43210")).toEqual({
      ok: true,
      value: "https://wa.me/919876543210",
    });
    expect(normalizeSocialUrl("google", "javascript:alert(1)").ok).toBe(false);
  });

  it("serializes and parses social links without requiring schema changes", () => {
    const serialized = serializeSocialLinks({
      google: "https://g.page/r/demo",
      instagram: "https://www.instagram.com/tapifyyy_",
      whatsapp: "https://wa.me/919876543210",
    });
    expect(serialized).toBeTruthy();
    expect(hasSocialLinks(serialized)).toBe(true);
    expect(parseSocialLinks(serialized)).toEqual({
      google: "https://g.page/r/demo",
      instagram: "https://www.instagram.com/tapifyyy_",
      whatsapp: "https://wa.me/919876543210",
    });
    expect(formatSocialSummary(serialized)).toBe("Google Review · Instagram · WhatsApp");
    expect(serializeSocialLinks({})).toBeNull();
  });

  it("renders 3-link passkey activation page and 3-button landing page", async () => {
    const actHtml = await socialActivationPage("CD-SOCIAL-001", "/styles.css").text();
    expect(actHtml).toContain('name="googleUrl"');
    expect(actHtml).toContain('name="instagramUrl"');
    expect(actHtml).toContain('name="whatsappUrl"');
    expect(actHtml).toContain('name="passkey"');

    const landingRes = socialsLandingPage("CD-SOCIAL-001", "Cafe Tap", {
      google: "https://g.page/r/demo",
      instagram: "https://www.instagram.com/tapifyyy_",
      whatsapp: "https://wa.me/919876543210",
    });
    expect(landingRes.headers.get("Cache-Control")).toBe("no-store");
    const html = await landingRes.text();
    expect(html).toContain("Cafe Tap");
    expect(html).toContain("1. Google Review");
    expect(html).toContain("2. Instagram");
    expect(html).toContain("3. WhatsApp");
    expect(html).toContain("https://g.page/r/demo");
    expect(html).toContain("https://www.instagram.com/tapifyyy_");
    expect(html).toContain("https://wa.me/919876543210");
    expect(html).toContain('href="https://tapifyyywebsite.vercel.app/"');
    expect(html).toContain('id="socials-pixel-card"');
    expect(html).toContain('id="tapifyyy-neon"');
    expect(html).toContain("TAPIFYYY");
  });

  it("renders NeonLogo and PixelCard React components cleanly for SSR", () => {
    const html = renderToString(
      React.createElement(
        PixelCard,
        { theme: "dark", trigger: "always" },
        React.createElement(NeonLogo, { text: "TAPIFYYY" }),
      ),
    );
    expect(html).toContain("pixel-card");
    expect(html).toContain("neon-logo-container");
    expect(html).toContain("TAPIFYYY");
  });
});
