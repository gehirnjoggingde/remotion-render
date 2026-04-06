import { Video } from "@remotion/media";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { ColorConfig } from "../schema";

// ─── Ken Burns directions (alternating per clip) ──────────────────────────────

const KB_DIRECTIONS = [
  { x: [0, -25],  y: [0, -15], scale: [1, 1.08] },
  { x: [-20, 20], y: [-10, 5], scale: [1, 1.06] },
  { x: [20, -10], y: [0, -20], scale: [1.04, 1.1] },
  { x: [0, 25],   y: [-15, 5], scale: [1, 1.07] },
  { x: [-15, 10], y: [10, -5], scale: [1.02, 1.09] },
] as const;

// ─── Single clip with Ken Burns ───────────────────────────────────────────────

type ClipProps = {
  src: string;
  durationInFrames: number;
  directionIndex: number;
};

const KenBurnsClip: React.FC<ClipProps> = ({ src, durationInFrames, directionIndex }) => {
  const frame = useCurrentFrame();
  const dir = KB_DIRECTIONS[directionIndex % KB_DIRECTIONS.length];

  const scale = interpolate(frame, [0, durationInFrames], dir.scale, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const x = interpolate(frame, [0, durationInFrames], dir.x, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [0, durationInFrames], dir.y, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          inset: "-10%",
          transform: `scale(${scale}) translate(${x}px, ${y}px)`,
        }}
      >
        <Video
          src={staticFile(src)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
          muted
          loop
        />
      </div>
    </AbsoluteFill>
  );
};

// ─── Gradient fallback (when no clips available) ──────────────────────────────

const GradientFallback: React.FC<{ colors: ColorConfig }> = ({ colors }) => {
  const frame = useCurrentFrame();

  const shift = frame * 0.5;

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at ${50 + Math.sin(shift * 0.02) * 20}% ${50 + Math.cos(shift * 0.015) * 15}%,
          ${colors.primary}40 0%,
          ${colors.bg} 60%)`,
      }}
    />
  );
};

// ─── Flash overlay at cut points ──────────────────────────────────────────────

const FlashOverlay: React.FC<{ cutPoints: number[] }> = ({ cutPoints }) => {
  const frame = useCurrentFrame();

  const flashOpacity = cutPoints.reduce((acc, cp) => {
    const local = frame - cp;
    if (local >= 0 && local < 8) {
      return Math.max(
        acc,
        interpolate(local, [0, 8], [0.65, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      );
    }
    return acc;
  }, 0);

  if (flashOpacity === 0) return null;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: "white",
        opacity: flashOpacity,
        pointerEvents: "none",
        zIndex: 5,
      }}
    />
  );
};

// ─── Vignette + dark overlay ──────────────────────────────────────────────────

const Overlays: React.FC<{ colors: ColorConfig; cutPoints: number[] }> = ({
  colors,
  cutPoints,
}) => {
  const frame = useCurrentFrame();

  // Vignette intensifies near end of countdown
  const lastCut = cutPoints[cutPoints.length - 1] ?? 0;
  const vignetteIntensity = interpolate(
    frame,
    [0, lastCut],
    [0.55, 0.75],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Color tint pulses on last second before answer
  const secondToLastCut = cutPoints[cutPoints.length - 2] ?? 0;
  const tensionOpacity =
    frame >= secondToLastCut
      ? interpolate(frame, [secondToLastCut, lastCut], [0, 0.18], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  return (
    <>
      {/* Dark overlay — always */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: `rgba(0,0,0,${vignetteIntensity * 0.7})`,
          zIndex: 1,
        }}
      />
      {/* Color tension tint */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: colors.primary,
          opacity: tensionOpacity,
          zIndex: 2,
          mixBlendMode: "color",
        }}
      />
      {/* Vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at 50% 40%, transparent 30%, rgba(0,0,0,${vignetteIntensity}) 100%)`,
          zIndex: 3,
        }}
      />
    </>
  );
};

// ─── Main Background component ────────────────────────────────────────────────

type BackgroundProps = {
  clips?: string[];           // paths relative to public/, e.g. "clips/q1/clip-0.mp4"
  cutPoints: number[];        // frames at which to cut to next clip
  totalFrames: number;
  colors: ColorConfig;
};

export const Background: React.FC<BackgroundProps> = ({
  clips,
  cutPoints,
  totalFrames,
  colors,
}) => {
  const hasClips = clips && clips.length > 0;

  // Build clip segments: [ {from, durationInFrames, src} ]
  const segments = hasClips
    ? clips!.map((src, i) => {
        const from = i === 0 ? 0 : cutPoints[i - 1] ?? 0;
        const to =
          i < cutPoints.length ? cutPoints[i] : totalFrames;
        return { src, from, durationInFrames: Math.max(1, to - from), index: i };
      })
    : [];

  return (
    <AbsoluteFill style={{ zIndex: 0 }}>
      {/* Clip layers */}
      {hasClips
        ? segments.map((seg) => (
            <Sequence
              key={seg.index}
              from={seg.from}
              durationInFrames={seg.durationInFrames}
            >
              <KenBurnsClip
                src={seg.src}
                durationInFrames={seg.durationInFrames}
                directionIndex={seg.index}
              />
            </Sequence>
          ))
        : <GradientFallback colors={colors} />}

      {/* Flash at every cut */}
      {hasClips && <FlashOverlay cutPoints={cutPoints} />}

      {/* Dark overlay + vignette */}
      <Overlays colors={colors} cutPoints={cutPoints} />
    </AbsoluteFill>
  );
};
