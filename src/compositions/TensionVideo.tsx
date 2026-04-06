import { AbsoluteFill, Series } from "remotion";
import { z } from "zod";
import { Hook } from "../components/Hook";
import { TensionBlock, TENSION_BLOCK_FRAMES } from "../components/QuestionBlock";
import { Scoreboard } from "../components/Scoreboard";
import { FPS, VideoPropsSchema } from "../schema";

export const TensionVideoSchema = VideoPropsSchema;

// ─── Timing ───────────────────────────────────────────────────────────────────
// Hook: 3s = 90 frames
// Each question: 20s = 600 frames
// Scoreboard outro: 5s = 150 frames
// 2 questions: 90 + 2*600 + 150 = 1440 frames = 48s
// 3 questions: 90 + 3*600 + 150 = 1740 frames = 58s

const HOOK_FRAMES = 3 * FPS;    // 90
const OUTRO_FRAMES = 5 * FPS;   // 150

export const TENSION_TOTAL_FRAMES = (questionCount: number) =>
  HOOK_FRAMES + questionCount * TENSION_BLOCK_FRAMES + OUTRO_FRAMES;

// ─── Component ────────────────────────────────────────────────────────────────

export const TensionVideo: React.FC<z.infer<typeof TensionVideoSchema>> = ({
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
            durationInFrames={TENSION_BLOCK_FRAMES}
            premountFor={FPS}
          >
            <TensionBlock
              question={question}
              questionNumber={i + 1}
              totalQuestions={questions.length}
              colorScheme={colorScheme}
            />
          </Series.Sequence>
        ))}

        {/* Scoreboard outro */}
        <Series.Sequence durationInFrames={OUTRO_FRAMES} premountFor={FPS}>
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
