import { ImageResponse } from "next/og";
import { logoMarkSvg } from "@/lib/logo-svg";

// Icona per "Aggiungi a Home" su iPhone/iPad: la X di SportX su fondo bianco.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const src = `data:image/svg+xml;base64,${Buffer.from(logoMarkSvg({ side: 1060 })).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={180} height={180} alt="" />
      </div>
    ),
    size,
  );
}
