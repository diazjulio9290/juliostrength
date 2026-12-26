import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "JulioStrength — Lift with intent. 1:1 online coaching.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function SocialCard() {
  const [anton, photo] = await Promise.all([
    readFile(path.join(process.cwd(), "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff")),
    readFile(path.join(process.cwd(), "public/images/coach/hero.jpg")),
  ]);
  const portrait = `data:image/jpeg;base64,${photo.toString("base64")}`;

  return new ImageResponse(
    <div style={{ display: "flex", background: "#0b0c0c", color: "#f8f8f3", width: "100%", height: "100%", fontFamily: "Anton" }}>
      <div style={{ position: "absolute", display: "flex", width: 660, height: 880, top: -125, right: -40,
        backgroundImage: `url(${portrait})`, backgroundSize: "cover" }} />
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "54px 70px",
        backgroundImage: "linear-gradient(90deg, #0b0c0c 49%, transparent 70%)" }}>
        <div style={{ fontSize: 34, letterSpacing: 1, color: "#d5fe48" }}>JULIOSTRENGTH</div>
        <div style={{ fontSize: 150, marginTop: 44, lineHeight: 1.08 }}>LIFT WITH</div>
        <div style={{ fontSize: 150, color: "#d5fe48", transform: "skewX(-9deg)", lineHeight: 1.08 }}>INTENT.</div>
        <div style={{ fontSize: 29, marginTop: 48, letterSpacing: 2 }}>1:1 ONLINE COACHING</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Anton", data: anton, weight: 400 }] },
  );
}
