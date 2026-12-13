import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Ola Charge Tracker — know what a charge costs, in rupees";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          background: "linear-gradient(135deg, #0a0e17 0%, #12233f 55%, #0a2e22 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "72px",
              height: "72px",
              borderRadius: "18px",
              background: "#2f7cff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "40px",
              fontWeight: 800,
              color: "#ffffff",
            }}
          >
            ⚡
          </div>
          <div style={{ fontSize: "30px", fontWeight: 700, letterSpacing: "-0.5px" }}>
            Ola Charge Tracker
          </div>
        </div>

        <div
          style={{
            fontSize: "68px",
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: "-1px",
            marginTop: "44px",
            maxWidth: "960px",
          }}
        >
          Know exactly what one full charge costs you, in rupees.
        </div>

        <div style={{ fontSize: "26px", color: "#b6c4dc", marginTop: "28px", maxWidth: "940px" }}>
          Free forever charging logbook for Ola S1 riders — real-bill rates, cost per km, battery
          health &amp; petrol savings.
        </div>

        <div style={{ display: "flex", gap: "14px", marginTop: "44px" }}>
          {["Free forever", "No sign-up demo", "Unlimited logs"].map((chip) => (
            <div
              key={chip}
              style={{
                fontSize: "20px",
                fontWeight: 600,
                color: "#ffffff",
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.25)",
                borderRadius: "999px",
                padding: "10px 22px",
              }}
            >
              {chip}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
