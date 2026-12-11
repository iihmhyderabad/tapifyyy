import googleArtwork from "@/assets/google-card.png";
import instagramArtwork from "@/assets/instagram-card.png";
import socialArtwork from "@/assets/Social.PNG";
import { MasterNfcCard } from "@/components/master-nfc-card";
import type { CardDesign } from "@/lib/card-designs";

export function DesignCard({
  design,
  code,
  url,
}: {
  design: CardDesign;
  code: string;
  url: string;
}) {
  if (design === "instagram") {
    return (
      <MasterNfcCard
        code={code}
        url={url}
        artwork={instagramArtwork}
        alt="Instagram NFC Card"
        cardClassName="card-design-canvas instagram-card-container"
        qrClassName="master-nfc-qr instagram-qr-slot"
        idClassName="master-nfc-id instagram-id-slot"
      />
    );
  }

  if (design === "social") {
    return (
      <MasterNfcCard
        code={code}
        url={url}
        artwork={socialArtwork}
        alt="All-in-One Socials NFC Card"
        cardClassName="card-design-canvas social-card-container"
        qrClassName="master-nfc-qr social-qr-slot"
        idClassName="master-nfc-id social-id-slot"
      />
    );
  }

  return (
    <MasterNfcCard
      code={code}
      url={url}
      artwork={googleArtwork}
      alt="Google Review NFC Card"
      cardClassName="card-design-canvas google-card-container"
      qrClassName="master-nfc-qr google-qr-slot"
      idClassName="master-nfc-id google-id-slot"
    />
  );
}
