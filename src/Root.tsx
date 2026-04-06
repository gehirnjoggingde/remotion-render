import "./style.css";
import { Composition } from "remotion";
import {
  RapidFireVideo,
  RapidFireVideoSchema,
  RAPID_FIRE_TOTAL_FRAMES,
} from "./compositions/RapidFireVideo";
import {
  TensionVideo,
  TensionVideoSchema,
  TENSION_TOTAL_FRAMES,
} from "./compositions/TensionVideo";
import {
  DEFAULT_RAPID_FIRE_PROPS,
  DEFAULT_TENSION_PROPS,
  FPS,
} from "./schema";
import {
  LongformVideo,
  LongformVideoSchema,
  DEFAULT_LONGFORM_PROPS,
  calculateMetadata as longformCalculateMetadata,
} from "./compositions/LongformVideo";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* ── Rapid-Fire Format (61s / TikTok Revenue) ────────────────────── */}
      <Composition
        id="RapidFire"
        component={RapidFireVideo}
        fps={FPS}
        width={1080}
        height={1920}
        durationInFrames={RAPID_FIRE_TOTAL_FRAMES(DEFAULT_RAPID_FIRE_PROPS.questions.length)}
        schema={RapidFireVideoSchema}
        defaultProps={DEFAULT_RAPID_FIRE_PROPS}
      />

      {/* ── Tension Format (45-58s / YouTube Shorts + Reels) ────────────── */}
      <Composition
        id="Tension"
        component={TensionVideo}
        fps={FPS}
        width={1080}
        height={1920}
        durationInFrames={TENSION_TOTAL_FRAMES(DEFAULT_TENSION_PROPS.questions.length)}
        schema={TensionVideoSchema}
        defaultProps={DEFAULT_TENSION_PROPS}
      />

      {/* ── Longform YouTube (10min, images + AI video clips + captions) ── */}
      <Composition
        id="Longform"
        component={LongformVideo}
        fps={24}
        width={1920}
        height={1080}
        durationInFrames={240}
        schema={LongformVideoSchema}
        defaultProps={DEFAULT_LONGFORM_PROPS}
        calculateMetadata={longformCalculateMetadata}
      />
    </>
  );
};
