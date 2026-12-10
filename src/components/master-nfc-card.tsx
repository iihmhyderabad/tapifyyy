import { QRCodeSVG } from "qrcode.react";
import defaultArtwork from "@/assets/google-card.png";

/** Keep the uploaded pixels intact; replace only the QR and printed ID slots. */
export function MasterNfcCard({
  code,
  url,
  artwork = defaultArtwork,
  alt = "Google Review NFC card",
  qrClassName = "master-nfc-qr google-qr-slot",
  idClassName,
  cardClassName = "card-design-canvas google-card-container",
}: {
  code: string;
  url: string;
  artwork?: string;
  alt?: string;
  qrClassName?: string;
  idClassName?: string;
  cardClassName?: string;
}) {
  return (
    <div className={`master-nfc-card ${cardClassName}`}>
      <img
        className="master-nfc-artwork card-artwork-img"
        src={artwork}
        alt={alt}
        draggable={false}
      />
      <div className={qrClassName}>
        <QRCodeSVG value={url} size={232} marginSize={4} level="M" />
      </div>
      <div
        className={
          idClassName ||
          `master-nfc-id google-id-slot${code.length > 10 ? " master-nfc-id-long" : ""}`
        }
      >
        {code}
      </div>
    </div>
  );
}
