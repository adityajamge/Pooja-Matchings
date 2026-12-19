import { ImageResponse } from "next/og";

// Generates the app icon on the fly so there are no image files to maintain.
const SIZES: Record<string, { px: number; maskable: boolean }> = {
  "180": { px: 180, maskable: false },
  "192": { px: 192, maskable: false },
  "512": { px: 512, maskable: false },
  "512-maskable": { px: 512, maskable: true },
};

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const spec = SIZES[(await params).size];
  if (!spec) return new Response("Not found", { status: 404 });

  const { px, maskable } = spec;
  // Maskable icons must keep the artwork inside the central 80% safe zone.
  const fontSize = Math.round(px * (maskable ? 0.36 : 0.46));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1d5fe0",
          color: "#ffffff",
          fontSize,
          fontWeight: 800,
          letterSpacing: -2,
          borderRadius: maskable ? 0 : Math.round(px * 0.2),
        }}
      >
        PM
      </div>
    ),
    { width: px, height: px },
  );
}
