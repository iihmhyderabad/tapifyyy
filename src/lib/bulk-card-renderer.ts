import QRCode from "qrcode";
import googleArtwork from "@/assets/google-card.png";
import instagramArtwork from "@/assets/instagram-card.png";
import socialArtwork from "@/assets/Social.PNG";

export type BulkCardType = "master-nfc" | "google-design" | "instagram-design" | "social-design";

export interface BulkCardLayout {
  artworkUrl: string;
  qr: {
    x: number;
    y: number;
    size: number;
    radius: number;
    bg: string;
  };
  id: {
    x: number;
    y: number;
    width: number;
    height: number;
    radius: number;
    bg: string;
    fontSize: number;
  };
}

export const BULK_BASE_PX = 384;
export const BULK_EXPORT_PX = 1200;
const SCALE = BULK_EXPORT_PX / BULK_BASE_PX;

export function getBulkCardLayout(cardType: BulkCardType): BulkCardLayout {
  if (cardType === "instagram-design") {
    return {
      artworkUrl: instagramArtwork,
      qr: {
        x: 0.644 * BULK_EXPORT_PX,
        y: 0.6 * BULK_EXPORT_PX,
        size: 0.23 * BULK_EXPORT_PX,
        radius: 4 * SCALE,
        bg: "#ffffff",
      },
      id: {
        x: 0.639 * BULK_EXPORT_PX,
        y: 0.846 * BULK_EXPORT_PX,
        width: 0.24 * BULK_EXPORT_PX,
        height: 0.03 * BULK_EXPORT_PX,
        radius: 3 * SCALE,
        bg: "#ffffff",
        fontSize: 10 * SCALE,
      },
    };
  }

  if (cardType === "social-design") {
    return {
      artworkUrl: socialArtwork,
      qr: {
        x: 0.636 * BULK_EXPORT_PX,
        y: 0.638 * BULK_EXPORT_PX,
        size: 0.22 * BULK_EXPORT_PX,
        radius: 4 * SCALE,
        bg: "#fefefe",
      },
      id: {
        x: 0.631 * BULK_EXPORT_PX,
        y: 0.868 * BULK_EXPORT_PX,
        width: 0.23 * BULK_EXPORT_PX,
        height: 0.03 * BULK_EXPORT_PX,
        radius: 3 * SCALE,
        bg: "#fefefe",
        fontSize: 10 * SCALE,
      },
    };
  }

  return {
    artworkUrl: googleArtwork,
    qr: {
      x: 0.634 * BULK_EXPORT_PX,
      y: 0.671 * BULK_EXPORT_PX - 6 * SCALE,
      size: 0.205 * BULK_EXPORT_PX,
      radius: 4 * SCALE,
      bg: "#ffffff",
    },
    id: {
      x: 0.629 * BULK_EXPORT_PX,
      y: 0.888 * BULK_EXPORT_PX - 5.25 * SCALE,
      width: 0.22 * BULK_EXPORT_PX,
      height: 0.03 * BULK_EXPORT_PX,
      radius: 3 * SCALE,
      bg: "#ffffff",
      fontSize: 10 * SCALE,
    },
  };
}

/** Load and decode the template artwork once so every exported card has its pixels ready synchronously. */
export async function loadDecodedArtwork(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "sync";

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not load card template image. Please try again."));
    img.src = src;
  });

  if (typeof img.decode === "function") {
    await img.decode();
  }

  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    throw new Error("Card template image failed to decode.");
  }

  return img;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/**
 * Render a print-ready 1200x1200 card PNG directly onto HTML5 Canvas using a pre-decoded
 * master artwork image. Avoids SVG foreignObject rasterization dropouts during bulk exports.
 */
export function renderCardDataUrl(
  layout: BulkCardLayout,
  artwork: HTMLImageElement,
  code: string,
  url: string,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = BULK_EXPORT_PX;
  canvas.height = BULK_EXPORT_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D rendering is unavailable in this browser.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, BULK_EXPORT_PX, BULK_EXPORT_PX);

  ctx.save();
  drawRoundedRectPath(ctx, 0, 0, BULK_EXPORT_PX, BULK_EXPORT_PX, 12 * SCALE);
  ctx.clip();

  ctx.drawImage(artwork, 0, 0, BULK_EXPORT_PX, BULK_EXPORT_PX);

  // QR background container
  ctx.fillStyle = layout.qr.bg;
  drawRoundedRectPath(ctx, layout.qr.x, layout.qr.y, layout.qr.size, layout.qr.size, layout.qr.radius);
  ctx.fill();

  // Sharp vector-grid QR modules with 4-module quiet zone (matching <QRCodeSVG marginSize={4} level="M" />)
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const moduleCount = qr.modules.size;
  const margin = 4;
  const totalModules = moduleCount + margin * 2;
  const cell = layout.qr.size / totalModules;

  ctx.fillStyle = "#000000";
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (!qr.modules.get(row, col)) continue;
      const rx = layout.qr.x + (col + margin) * cell;
      const ry = layout.qr.y + (row + margin) * cell;
      ctx.fillRect(rx, ry, cell + 0.35, cell + 0.35);
    }
  }

  // Card ID slot
  ctx.fillStyle = layout.id.bg;
  drawRoundedRectPath(ctx, layout.id.x, layout.id.y, layout.id.width, layout.id.height, layout.id.radius);
  ctx.fill();

  ctx.fillStyle = "#111111";
  ctx.font = `700 ${layout.id.fontSize}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(code, layout.id.x + layout.id.width / 2, layout.id.y + layout.id.height / 2 + 1);

  ctx.restore();
  return canvas.toDataURL("image/png");
}
