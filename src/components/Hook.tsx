import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CATEGORY_EMOJI, COLOR_SCHEMES, ColorScheme } from "../schema";

type Props = {
  text: string;
  colorScheme: ColorScheme;
  category: string;
};

export const Hook: React.FC<Props> = ({ text, colorScheme, category }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = COLOR_SCHEMES[colorScheme];

  const emojiScale = spring({
    frame,
    fps,
    config: { damping: 8, stiffness: 180 },
  });

  const textOpacity = interpolate(frame, [0.5 * fps, 1.5 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const textY = interpolate(frame, [0.5 * fps, 1.5 * fps], [40, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const glowPulse = interpolate(
    Math.sin((frame / fps) * Math.PI * 1.5),
    [-1, 1],
    [0.4, 0.8],
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        padding: "80px 60px",
        fontFamily: "'Arial Black', 'Arial Bold', Arial, sans-serif",
      }}
    >
      {/* Ambient glow */}
      <div
        style={{
          position: "absolute",
          width: "500px",
          height: "500px",
          borderRadius: "50%",
          background: colors.primary,
          filter: "blur(120px)",
          opacity: glowPulse * 0.5,
        }}
      />

      {/* Category emoji */}
      <div
        style={{
          fontSize: "140px",
          transform: `scale(${emojiScale})`,
          marginBottom: "48px",
          lineHeight: 1,
        }}
      >
        {CATEGORY_EMOJI[category] ?? "🧠"}
      </div>

      {/* Hook text */}
      <div
        style={{
          opacity: textOpacity,
          transform: `translateY(${textY}px)`,
          textAlign: "center",
          color: "#FFFFFF",
          fontSize: "68px",
          fontWeight: 900,
          lineHeight: 1.2,
          textShadow: `0 0 60px ${colors.glow}`,
          maxWidth: "900px",
        }}
      >
        {text}
      </div>

      {/* Decorative line */}
      <div
        style={{
          marginTop: "56px",
          width: interpolate(frame, [1 * fps, 2.5 * fps], [0, 200], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          height: "4px",
          backgroundColor: colors.primary,
          borderRadius: "2px",
          boxShadow: `0 0 20px ${colors.primary}`,
        }}
      />
    </AbsoluteFill>
  );
};
