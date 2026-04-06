import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ColorConfig } from "../schema";

type Props = {
  totalSeconds: number; // e.g. 3 for rapid-fire, 10 for tension
  colors: ColorConfig;
  size?: number;
};

export const CountdownRing: React.FC<Props> = ({
  totalSeconds,
  colors,
  size = 280,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const totalFrames = totalSeconds * fps;
  const currentSecond = totalSeconds - Math.floor(frame / fps);
  const clampedSecond = Math.max(1, Math.min(totalSeconds, currentSecond));

  // Progress: 1 = full ring, 0 = empty ring
  const progress = interpolate(frame, [0, totalFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Color shifts from primary → yellow → red as time runs out
  const urgency = interpolate(frame, [0, totalFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const ringColor =
    urgency < 0.5
      ? colors.primary
      : urgency < 0.8
        ? "#FACC15"
        : "#EF4444";

  // Number pops in on each new second
  const secondChangeFrame = frame % fps;
  const numberScale = spring({
    frame: secondChangeFrame,
    fps,
    config: { damping: 12, stiffness: 300 },
  });

  // Pulsing glow intensity
  const glowOpacity = interpolate(
    Math.sin((frame / fps) * Math.PI * 2),
    [-1, 1],
    [0.3, 0.8],
  );

  const radius = (size / 2) * 0.8;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Glow behind ring */}
      <div
        style={{
          position: "absolute",
          width: size * 0.85,
          height: size * 0.85,
          borderRadius: "50%",
          background: ringColor,
          filter: `blur(${size * 0.12}px)`,
          opacity: glowOpacity * 0.4,
        }}
      />

      {/* SVG ring */}
      <svg
        width={size}
        height={size}
        style={{ position: "absolute", transform: "rotate(-90deg)" }}
      >
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={size * 0.06}
        />
        {/* Progress ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={size * 0.06}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ filter: `drop-shadow(0 0 ${size * 0.05}px ${ringColor})` }}
        />
      </svg>

      {/* Countdown number */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          fontSize: size * 0.45,
          fontWeight: 900,
          color: ringColor,
          transform: `scale(${numberScale})`,
          textShadow: `0 0 ${size * 0.15}px ${ringColor}`,
          fontFamily: "'Arial Black', 'Arial Bold', Arial, sans-serif",
          lineHeight: 1,
        }}
      >
        {clampedSecond}
      </div>
    </div>
  );
};
