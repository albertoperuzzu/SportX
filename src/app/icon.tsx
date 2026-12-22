import { ImageResponse } from "next/og";
import { logoMarkSvg } from "@/lib/logo-svg";

// Favicon e icona PWA: la X di SportX.
export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  const src = `data:image/svg+xml;base64,${Buffer.from(logoMarkSvg({ side: 1000 })).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={512} height={512} alt="" />
      </div>
    ),
    size,
  );
}
