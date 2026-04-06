import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLOR_SCHEMES, ColorConfig, ColorScheme, Question } from "../schema";

type Props = {
  questions: Question[];
  colorScheme: ColorScheme;
  outroText?: string;
};

const AnswerRow: React.FC<{
  question: Question;
  index: number;
  colors: ColorConfig;
}> = ({ question, index, colors }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delay = index * 0.12 * fps;
  const slideIn = spring({
    frame: frame - delay,
    fps,
    config: { damping: 18, stiffness: 200 },
  });

  const x = interpolate(slideIn, [0, 1], [-80, 0]);
  const opacity = interpolate(slideIn, [0, 0.4], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "20px",
        opacity,
        transform: `translateX(${x}px)`,
        padding: "16px 0",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      {/* Answer badge */}
      <div
        style={{
          minWidth: "52px",
          height: "52px",
          borderRadius: "50%",
          backgroundColor: `${colors.correct}22`,
          border: `2px solid ${colors.correct}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: colors.correct,
          fontSize: "24px",
          fontWeight: 900,
          flexShrink: 0,
          fontFamily: "'Arial Black', Arial, sans-serif",
        }}
      >
        {index + 1}
      </div>

      <div style={{ flex: 1 }}>
        {/* Question snippet */}
        <div
          style={{
            color: "rgba(255,255,255,0.55)",
            fontSize: "28px",
            lineHeight: 1.3,
            marginBottom: "6px",
            fontFamily: "Arial, sans-serif",
          }}
        >
          {question.question.length > 50
            ? question.question.slice(0, 50) + "…"
            : question.question}
        </div>
        {/* Answer */}
        <div
          style={{
            color: colors.correct,
            fontSize: "36px",
            fontWeight: 800,
            fontFamily: "'Arial Black', Arial, sans-serif",
          }}
        >
          {question.answer}
        </div>
      </div>
    </div>
  );
};

export const Scoreboard: React.FC<Props> = ({
  questions,
  colorScheme,
  outroText,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = COLOR_SCHEMES[colorScheme];

  const headerScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 220 },
  });

  const ctaOpacity = interpolate(
    frame,
    [(questions.length * 0.12 + 0.5) * fps, (questions.length * 0.12 + 1) * fps],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const ctaScale = spring({
    frame: frame - (questions.length * 0.12 + 0.5) * fps,
    fps,
    config: { damping: 12, stiffness: 200 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.bg,
        padding: "80px 60px 60px",
        display: "flex",
        flexDirection: "column",
        fontFamily: "Arial, sans-serif",
        overflowY: "hidden",
      }}
    >
      {/* Background glow */}
      <div
        style={{
          position: "absolute",
          top: "-100px",
          right: "-100px",
          width: "500px",
          height: "500px",
          borderRadius: "50%",
          background: colors.primary,
          filter: "blur(150px)",
          opacity: 0.2,
        }}
      />

      {/* Header */}
      <div
        style={{
          transform: `scale(${headerScale})`,
          marginBottom: "40px",
          transformOrigin: "left center",
        }}
      >
        <div
          style={{
            color: colors.accent,
            fontSize: "36px",
            fontWeight: 700,
            marginBottom: "4px",
          }}
        >
          Die Antworten
        </div>
        <div
          style={{
            width: "80px",
            height: "4px",
            backgroundColor: colors.primary,
            borderRadius: "2px",
          }}
        />
      </div>

      {/* Answer list */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {questions.map((q, i) => (
          <AnswerRow
            key={q.id}
            question={q}
            index={i}
            colors={colors}
          />
        ))}
      </div>

      {/* CTA */}
      <div
        style={{
          opacity: ctaOpacity,
          transform: `scale(${ctaScale})`,
          marginTop: "40px",
          backgroundColor: colors.primary,
          borderRadius: "20px",
          padding: "28px 40px",
          textAlign: "center",
          color: "#FFFFFF",
          fontSize: "38px",
          fontWeight: 800,
          boxShadow: `0 0 40px ${colors.glow}`,
          fontFamily: "'Arial Black', Arial, sans-serif",
        }}
      >
        {outroText ?? "Folge für täglich neue Rätsel! 🧠"}
      </div>
    </AbsoluteFill>
  );
};
