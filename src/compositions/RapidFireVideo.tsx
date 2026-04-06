import { AbsoluteFill, Series } from "remotion";
import { z } from "zod";
import { Hook } from "../components/Hook";
import { RapidFireBlock, RAPID_FIRE_BLOCK_FRAMES } from "../components/QuestionBlock";
import { Scoreboard } from "../components/Scoreboard";
import { FPS, VideoPropsSchema } from "../schema";

export const RapidFireVideoSchema = VideoPropsSchema;

// ─── Timing ───────────────────────────────────────────────────────────────────
const HOOK_FRAMES = 3 * FPS;    // 90 frames = 3s

// 7 questions × 240 frames + 90 + 120 = 1890 frames ≈ 63s
// Adjust question count via props to hit exactly 61s (1830 frames)
// With 7 questions: 90 + 7*240 + 120 = 1890 → slightly over
// We trim the outro to 60 frames to hit exactly 1830 = 61s
const OUTRO_FRAMES_61 = 60; // 2s outro → total: 90 + 1680 + 60 = 1830 = 61s

export const RAPID_FIRE_TOTAL_FRAMES = (questionCount: number) =>
  HOOK_FRAMES + questionCount * RAPID_FIRE_BLOCK_FRAMES + OUTRO_FRAMES_61;

// ─── Component ────────────────────────────────────────────────────────────────

export const RapidFireVideo: React.FC<z.infer<typeof RapidFireVideoSchema>> = ({
  hook,
  questions,
  colorScheme,
  category,
  outroText,
}) => {
  return (
    <AbsoluteFill>
      <Series>
        {/* Hook screen */}
        <Series.Sequence durationInFrames={HOOK_FRAMES} premountFor={FPS}>
          <Hook text={hook} colorScheme={colorScheme} category={category} />
        </Series.Sequence>

        {/* Question blocks */}
        {questions.map((question, i) => (
          <Series.Sequence
            key={question.id}
            durationInFrames={RAPID_FIRE_BLOCK_FRAMES}
            premountFor={FPS}
          >
            <RapidFireBlock
              question={question}
              questionNumber={i + 1}
              totalQuestions={questions.length}
              colorScheme={colorScheme}
            />
          </Series.Sequence>
        ))}

        {/* Scoreboard outro */}
        <Series.Sequence durationInFrames={OUTRO_FRAMES_61} premountFor={FPS}>
          <Scoreboard
            questions={questions}
            colorScheme={colorScheme}
            outroText={outroText}
          />
        </Series.Sequence>
      </Series>
    </AbsoluteFill>
  );
};
