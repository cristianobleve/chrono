import React from "react";
import type {
  OgBrandContext,
  OgProfileResolved,
  OgProjectResolved,
  OgProjectsIndexResolved,
} from "./ogData";

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

interface OgPaletteColors {
  bg: string;
  bgInset: string;
  ink: string;
  muted: string;
  subtle: string;
  line: string;
  surface: string;
}

function getPalette(theme: "dark" | "light"): OgPaletteColors {
  if (theme === "light") {
    return {
      bg: "#f8f8fa",
      bgInset: "#efeff2",
      ink: "#09090b",
      muted: "#52525b",
      subtle: "#71717a",
      line: "#e4e4e7",
      surface: "#ffffff",
    };
  }
  return {
    bg: "#06080c",
    bgInset: "#0d1017",
    ink: "#f4f6fa",
    muted: "#9ca3af",
    subtle: "#71717a",
    line: "#1f242f",
    surface: "#0d1017",
  };
}

function computeDisplayFontSize(text: string, maxPx = 74, minPx = 40): number {
  const len = text.length;
  if (len <= 14) return maxPx;
  if (len <= 20) return Math.max(minPx, maxPx - 10);
  if (len <= 28) return Math.max(minPx, maxPx - 20);
  if (len <= 38) return Math.max(minPx, maxPx - 28);
  return minPx;
}

function ChronoMarkSvg({ color, size = 34 }: { color: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth="1.6" />
      <circle cx="12" cy="12" r="5.5" stroke={color} strokeWidth="1.4" />
      <circle cx="12" cy="12" r="1.8" fill={color} />
    </svg>
  );
}

function BrandLockupRow({
  brand,
  colors,
  centered = false,
}: {
  brand: OgBrandContext;
  colors: OgPaletteColors;
  centered?: boolean;
}) {
  const cleanSlug = brand.instanceSlug.trim().toUpperCase();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: centered ? "center" : "flex-start",
        gap: "14px",
      }}
    >
      <ChronoMarkSvg color={colors.ink} size={32} />
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "baseline",
          gap: "10px",
        }}
      >
        <span
          style={{
            fontFamily: "Geist",
            fontSize: "24px",
            fontWeight: 600,
            letterSpacing: "0.22em",
            color: colors.ink,
          }}
        >
          CHRONO
        </span>
        {cleanSlug ? (
          <span
            style={{
              fontFamily: "GeistMono",
              fontSize: "19px",
              fontWeight: 500,
              letterSpacing: "0.14em",
              color: colors.muted,
            }}
          >
            / {cleanSlug}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function renderProfileOgElement(
  profile: OgProfileResolved,
  brand: OgBrandContext
): React.ReactElement {
  const colors = getPalette(brand.theme);

  if (!profile.found) {
    const fallbackSize = computeDisplayFontSize(profile.handle, 68, 34);
    return (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: colors.bg,
          backgroundImage: `radial-gradient(circle at 50% 42%, ${colors.bgInset} 0%, ${colors.bg} 78%)`,
          color: colors.ink,
          padding: "76px 120px",
          fontFamily: "Geist",
        }}
      >
        <BrandLockupRow brand={brand} colors={colors} centered />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            maxWidth: "860px",
          }}
        >
          <span
            style={{
              fontFamily: "Geist",
              fontSize: `${fallbackSize}px`,
              fontWeight: 600,
              letterSpacing: "-0.03em",
              color: colors.ink,
              textAlign: "center",
              lineHeight: 1.08,
            }}
          >
            {profile.handle}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span
            style={{
              fontFamily: "GeistMono",
              fontSize: "18px",
              fontWeight: 500,
              color: colors.subtle,
              letterSpacing: "0.06em",
            }}
          >
            {brand.siteUrl.replace(/^https?:\/\//i, "") || "chrono"}
          </span>
        </div>
      </div>
    );
  }

  const nameSize = computeDisplayFontSize(profile.displayName, 68, 42);
  return (
    <div
      style={{
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: colors.bg,
        backgroundImage: `radial-gradient(circle at 18% 22%, ${colors.bgInset} 0%, ${colors.bg} 74%)`,
        color: colors.ink,
        padding: "68px 80px",
        fontFamily: "Geist",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <BrandLockupRow brand={brand} colors={colors} />
        <span
          style={{
            fontFamily: "GeistMono",
            fontSize: "20px",
            fontWeight: 500,
            color: colors.muted,
          }}
        >
          {profile.handle}
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: "36px",
          width: "100%",
        }}
      >
        <div
          style={{
            width: "112px",
            height: "112px",
            borderRadius: "9999px",
            borderWidth: "1.5px",
            borderStyle: "solid",
            borderColor: colors.line,
            backgroundColor: colors.surface,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontFamily: "Geist",
              fontSize: "36px",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: colors.ink,
            }}
          >
            {profile.initials}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            maxWidth: "880px",
          }}
        >
          <span
            style={{
              fontFamily: "Geist",
              fontSize: `${nameSize}px`,
              fontWeight: 600,
              letterSpacing: "-0.035em",
              lineHeight: 1.05,
              color: colors.ink,
            }}
          >
            {profile.displayName}
          </span>
          {profile.subtitle ? (
            <span
              style={{
                fontFamily: "Geist",
                fontSize: "26px",
                fontWeight: 400,
                color: colors.muted,
                lineHeight: 1.3,
              }}
            >
              {profile.subtitle}
            </span>
          ) : null}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          borderTopWidth: "1px",
          borderTopStyle: "solid",
          borderTopColor: colors.line,
          paddingTop: "24px",
        }}
      >
        <span
          style={{
            fontFamily: "GeistMono",
            fontSize: "18px",
            fontWeight: 500,
            color: colors.muted,
          }}
        >
          {profile.handle}
        </span>
        <span
          style={{
            fontFamily: "GeistMono",
            fontSize: "18px",
            fontWeight: 500,
            color: colors.subtle,
          }}
        >
          {brand.siteUrl.replace(/^https?:\/\//i, "") || "chrono"}
        </span>
      </div>
    </div>
  );
}

export function renderProjectOgElement(
  project: OgProjectResolved,
  brand: OgBrandContext
): React.ReactElement {
  const colors = getPalette(brand.theme);
  const titleSize = computeDisplayFontSize(project.name, 68, 40);

  return (
    <div
      style={{
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: colors.bg,
        backgroundImage: `radial-gradient(circle at 82% 18%, ${colors.bgInset} 0%, ${colors.bg} 72%)`,
        color: colors.ink,
        padding: "68px 80px",
        fontFamily: "Geist",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <BrandLockupRow brand={brand} colors={colors} />
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: "20px",
          }}
        >
          <span
            style={{
              fontFamily: "GeistMono",
              fontSize: "20px",
              fontWeight: 500,
              color: colors.ink,
            }}
          >
            {project.identifier}
          </span>
          {project.status ? (
            <span
              style={{
                fontFamily: "GeistMono",
                fontSize: "18px",
                fontWeight: 500,
                color: colors.muted,
              }}
            >
              {project.status}
            </span>
          ) : null}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "18px",
          maxWidth: "1020px",
        }}
      >
        <span
          style={{
            fontFamily: "Geist",
            fontSize: `${titleSize}px`,
            fontWeight: 600,
            letterSpacing: "-0.035em",
            lineHeight: 1.06,
            color: colors.ink,
          }}
        >
          {project.name}
        </span>
        {project.summary ? (
          <span
            style={{
              fontFamily: "Geist",
              fontSize: "26px",
              fontWeight: 400,
              lineHeight: 1.38,
              color: colors.muted,
              maxWidth: "940px",
            }}
          >
            {project.summary}
          </span>
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          borderTopWidth: "1px",
          borderTopStyle: "solid",
          borderTopColor: colors.line,
          paddingTop: "24px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: "28px",
          }}
        >
          <span
            style={{
              fontFamily: "GeistMono",
              fontSize: "18px",
              fontWeight: 500,
              color: colors.muted,
            }}
          >
            /{project.slug}
          </span>
          {project.progressLabel ? (
            <span
              style={{
                fontFamily: "GeistMono",
                fontSize: "18px",
                fontWeight: 500,
                color: colors.ink,
              }}
            >
              {project.progressLabel}
            </span>
          ) : null}
          {project.targetDateLabel ? (
            <span
              style={{
                fontFamily: "GeistMono",
                fontSize: "18px",
                fontWeight: 500,
                color: colors.muted,
              }}
            >
              Target {project.targetDateLabel}
            </span>
          ) : null}
        </div>
        <span
          style={{
            fontFamily: "GeistMono",
            fontSize: "18px",
            fontWeight: 500,
            color: colors.subtle,
          }}
        >
          {brand.siteUrl.replace(/^https?:\/\//i, "") || "chrono"}
        </span>
      </div>
    </div>
  );
}

export function renderProjectsIndexOgElement(
  indexInfo: OgProjectsIndexResolved,
  brand: OgBrandContext
): React.ReactElement {
  const colors = getPalette(brand.theme);
  return (
    <div
      style={{
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: colors.bg,
        backgroundImage: `radial-gradient(circle at 80% 20%, ${colors.bgInset} 0%, ${colors.bg} 74%)`,
        color: colors.ink,
        padding: "68px 80px",
        fontFamily: "Geist",
      }}
    >
      <BrandLockupRow brand={brand} colors={colors} />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          maxWidth: "960px",
        }}
      >
        <span
          style={{
            fontFamily: "Geist",
            fontSize: "74px",
            fontWeight: 600,
            letterSpacing: "-0.04em",
            lineHeight: 1.02,
            color: colors.ink,
          }}
        >
          Projects
        </span>
        <span
          style={{
            fontFamily: "Geist",
            fontSize: "28px",
            fontWeight: 400,
            lineHeight: 1.35,
            color: colors.muted,
          }}
        >
          {typeof indexInfo.projectCount === "number"
            ? `${indexInfo.projectCount} tracked projects in ${brand.brandTitle}`
            : `Project directory and delivery timeline in ${brand.brandTitle}`}
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          borderTopWidth: "1px",
          borderTopStyle: "solid",
          borderTopColor: colors.line,
          paddingTop: "24px",
        }}
      >
        <span
          style={{
            fontFamily: "GeistMono",
            fontSize: "18px",
            fontWeight: 500,
            color: colors.muted,
          }}
        >
          {typeof indexInfo.activeCount === "number"
            ? `${indexInfo.activeCount} active`
            : "/projects"}
        </span>
        <span
          style={{
            fontFamily: "GeistMono",
            fontSize: "18px",
            fontWeight: 500,
            color: colors.subtle,
          }}
        >
          {brand.siteUrl.replace(/^https?:\/\//i, "") || "chrono"}
        </span>
      </div>
    </div>
  );
}
