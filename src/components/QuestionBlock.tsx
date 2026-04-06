import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLOR_SCHEMES, ColorConfig, ColorScheme, FPS, Question } from "../schema";
import { Background } from "./Background";
import { CountdownRing } from "./CountdownRing";

// ─── Shared: Answer Reveal ────────────────────────────────────────────────────

const AnswerReveal: React.FC<{
  answer: string;
  explanation?: string;
  colors: ColorConfig;
}> = ({ answer, explanation, colors }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scale = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 280 },
  });

  const explanationOpacity = interpolate(frame, [0.5 * fps, 1.2 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    // Centered wrapper filling the full AbsoluteFill
    <AbsoluteFill
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "28px",
      }}
    >
      {/* Checkmark + Answer */}
      <div
        style={{
          transform: `scale(${scale})`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "20px",
        }}
      >
        <div
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            backgroundColor: colors.correct,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "36px",
            boxShadow: `0 0 30px ${colors.correct}`,
            flexShrink: 0,
          }}
        >
          ✓
        </div>
        <div
          style={{
            color: colors.correct,
            fontSize: "72px",
            fontWeight: 900,
            textShadow: `0 0 40px ${colors.correct}80`,
            fontFamily: "'Arial Black', 'Arial Bold', Arial, sans-serif",
            textAlign: "center",
          }}
        >
          {answer}
        </div>
      </div>

      {/* Explanation */}
      {explanation && (
        <div
          style={{
            opacity: explanationOpacity,
            color: "rgba(255,255,255,0.75)",
            fontSize: "36px",
            textAlign: "center",
            padding: "0 80px",
            lineHeight: 1.4,
            fontFamily: "Arial, sans-serif",
          }}
        >
          {explanation}
        </div>
      )}
    </AbsoluteFill>
  );
};

// ─── Shared: Counter Badge (top-right, away from content) ────────────────────

const CounterBadge: React.FC<{
  current: number;
  total: number;
  colors: ColorConfig;
}> = ({ current, total, colors }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const opacity = interpolate(frame, [0, 0.4 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: "80px",
        right: "60px",
        opacity,
        backgroundColor: `${colors.primary}25`,
        border: `2px solid ${colors.primary}`,
        borderRadius: "50px",
        padding: "14px 32px",
        color: colors.accent,
        fontSize: "34px",
        fontWeight: 700,
        fontFamily: "'Arial Black', Arial, sans-serif",
        zIndex: 10,
      }}
    >
      {current}/{total}
    </div>
  );
};

// ─── Rapid-Fire Question Block (8 seconds = 240 frames) ──────────────────────

const COUNTDOWN_START = 45;
const COUNTDOWN_SECS = 3;
const COUNTDOWN_FRAMES = COUNTDOWN_SECS * FPS; // 90
const FREEZE_START = COUNTDOWN_START + COUNTDOWN_FRAMES; // 135
const FREEZE_FRAMES = 15;   // 0.5s
const ANSWER_START = FREEZE_START + FREEZE_FRAMES; // 150
const ANSWER_FRAMES = 75;   // 2.5s
export const RAPID_FIRE_BLOCK_FRAMES = ANSWER_START + ANSWER_FRAMES + 15; // 240 = 8s

// Cut points: question shows → each countdown tick → answer reveal
const RF_CUT_POINTS = [60, 90, 120, ANSWER_START]; // frames 2s, 3s, 4s, 5s

type RapidFireBlockProps = {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  colorScheme: ColorScheme;
};

export const RapidFireBlock: React.FC<RapidFireBlockProps> = ({
  question,
  questionNumber,
  totalQuestions,
  colorScheme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = COLOR_SCHEMES[colorScheme];

  const fadeIn = interpolate(frame, [0, 0.3 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Question text fades out when answer appears
  const questionOpacity = interpolate(
    frame,
    [ANSWER_START - 10, ANSWER_START + 10],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.bg,
        opacity: fadeIn,
        fontFamily: "'Arial Black', 'Arial Bold', Arial, sans-serif",
      }}
    >
      {/* Dynamic background with fast cuts */}
      <Background
        clips={question.clips}
        cutPoints={RF_CUT_POINTS}
        totalFrames={RAPID_FIRE_BLOCK_FRAMES}
        colors={colors}
      />

      {/* Counter badge — top-right */}
      <CounterBadge
        current={questionNumber}
        total={totalQuestions}
        colors={colors}
      />

      {/* Question text — upper area, fades out on reveal */}
      <div
        style={{
          position: "absolute",
          top: "220px",
          left: "60px",
          right: "60px",
          opacity: questionOpacity,
          color: "#FFFFFF",
          fontSize: "58px",
          fontWeight: 800,
          textAlign: "center",
          lineHeight: 1.25,
          textShadow: "0 2px 20px rgba(0,0,0,0.8)",
        }}
      >
        {question.question}
      </div>

      {/* Countdown ring — lower area, explicit absolute position */}
      <Sequence from={COUNTDOWN_START} durationInFrames={COUNTDOWN_FRAMES} layout="none">
        <div
          style={{
            position: "absolute",
            bottom: "320px",
            left: "50%",
            transform: "translateX(-50%)",
          }}
        >
          <CountdownRing totalSeconds={COUNTDOWN_SECS} colors={colors} size={260} />
        </div>
      </Sequence>

      {/* Answer reveal — fully centered */}
      <Sequence from={ANSWER_START} premountFor={FPS}>
        <AnswerReveal
          answer={question.answer}
          explanation={question.explanation}
          colors={colors}
        />
      </Sequence>
    </AbsoluteFill>
  );
};

// ─── Tension Question Block (20 seconds = 600 frames) ────────────────────────

const T_COUNTDOWN_START = 90;
const T_COUNTDOWN_SECS = 10;
const T_COUNTDOWN_FRAMES = T_COUNTDOWN_SECS * FPS; // 300
const T_FREEZE_START = T_COUNTDOWN_START + T_COUNTDOWN_FRAMES; // 390
const T_FREEZE_FRAMES = 30;   // 1s
const T_ANSWER_START = T_FREEZE_START + T_FREEZE_FRAMES; // 420
const T_ANSWER_FRAMES = 150;  // 5s
const T_TRANSITION = 30;      // 1s
export const TENSION_BLOCK_FRAMES = T_ANSWER_START + T_ANSWER_FRAMES + T_TRANSITION; // 600 = 20s

// Cut every 2 countdown seconds + answer reveal → 6 cuts = 7 clips
const T_CUT_POINTS = [
  T_COUNTDOWN_START + 60,   // after 2s countdown
  T_COUNTDOWN_START + 120,  // after 4s
  T_COUNTDOWN_START + 180,  // after 6s
  T_COUNTDOWN_START + 240,  // after 8s
  T_ANSWER_START,           // answer reveal
];

type TensionBlockProps = {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  colorScheme: ColorScheme;
};

export const TensionBlock: React.FC<TensionBlockProps> = ({
  question,
  questionNumber,
  totalQuestions,
  colorScheme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = COLOR_SCHEMES[colorScheme];

  const fadeIn = interpolate(frame, [0, 0.5 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const questionOpacity = interpolate(
    frame,
    [T_ANSWER_START - 15, T_ANSWER_START + 15],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.bg,
        opacity: fadeIn,
        fontFamily: "'Arial Black', 'Arial Bold', Arial, sans-serif",
      }}
    >
      {/* Dynamic background with cuts every 2 countdown seconds */}
      <Background
        clips={question.clips}
        cutPoints={T_CUT_POINTS}
        totalFrames={TENSION_BLOCK_FRAMES}
        colors={colors}
      />

      {/* Counter badge — top-right */}
      <CounterBadge
        current={questionNumber}
        total={totalQuestions}
        colors={colors}
      />

      {/* Question text — upper area */}
      <div
        style={{
          position: "absolute",
          top: "200px",
          left: "80px",
          right: "80px",
          opacity: questionOpacity,
          color: "#FFFFFF",
          fontSize: "56px",
          fontWeight: 800,
          textAlign: "center",
          lineHeight: 1.3,
          textShadow: "0 2px 20px rgba(0,0,0,0.8)",
        }}
      >
        {question.question}
      </div>

      {/* Countdown ring — lower area */}
      <Sequence from={T_COUNTDOWN_START} durationInFrames={T_COUNTDOWN_FRAMES} layout="none">
        <div
          style={{
            position: "absolute",
            bottom: "280px",
            left: "50%",
            transform: "translateX(-50%)",
          }}
        >
          <CountdownRing totalSeconds={T_COUNTDOWN_SECS} colors={colors} size={320} />
        </div>
      </Sequence>

      {/* Answer reveal — fully centered */}
      <Sequence from={T_ANSWER_START} premountFor={FPS}>
        <AnswerReveal
          answer={question.answer}
          explanation={question.explanation}
          colors={colors}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
