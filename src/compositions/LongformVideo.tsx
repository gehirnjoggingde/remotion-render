import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion';
import type { CalculateMetadataFunction } from 'remotion';
import { z } from 'zod';
import { ChunkRenderer } from '../components/longform/ChunkRenderer';
import type { ChunkData } from '../components/longform/ChunkRenderer';

// ── Zod Schema ────────────────────────────────────────────────────────────────

const ClipSchema = z.object({
  url: z.string(),
  durationSeconds: z.number(),
  isVideo: z.boolean(),
});

const ChunkSchema = z.object({
  chunkNumber: z.number(),
  voiceoverUrl: z.string(),
  durationSeconds: z.number(),
  clips: z.array(ClipSchema),
  captionsSrt: z.string().default(''),
});

export const LongformVideoSchema = z.object({
  chunks: z.array(ChunkSchema),
});

export type LongformVideoProps = z.infer<typeof LongformVideoSchema>;

// ── Default props (for Studio preview) ───────────────────────────────────────

export const DEFAULT_LONGFORM_PROPS: LongformVideoProps = {
  chunks: [
    {
      chunkNumber: 1,
      voiceoverUrl: 'https://remotion.media/audio.mp3',
      durationSeconds: 10,
      clips: [
        { url: 'https://remotion.media/bbb.mp4', durationSeconds: 5, isVideo: true },
        { url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1920', durationSeconds: 5, isVideo: false },
      ],
      captionsSrt: '',
    },
  ],
};

// ── calculateMetadata — dynamic duration from chunk sum ───────────────────────

export const calculateMetadata: CalculateMetadataFunction<LongformVideoProps> = ({ props }) => {
  const totalSeconds = props.chunks.reduce((sum, c) => sum + c.durationSeconds, 0);
  return {
    durationInFrames: Math.ceil(totalSeconds * 24),
    fps: 24,
    width: 1920,
    height: 1080,
  };
};

// ── Composition ───────────────────────────────────────────────────────────────

export const LongformVideo: React.FC<LongformVideoProps> = ({ chunks }) => {
  const { fps } = useVideoConfig();

  // Calculate start frame for each chunk
  let offsetFrames = 0;
  const chunkOffsets: { chunk: ChunkData; startFrame: number; frames: number }[] = [];
  for (const chunk of chunks) {
    const frames = Math.round(chunk.durationSeconds * fps);
    chunkOffsets.push({ chunk, startFrame: offsetFrames, frames });
    offsetFrames += frames;
  }

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {chunkOffsets.map(({ chunk, startFrame, frames }) => (
        <Sequence
          key={chunk.chunkNumber}
          from={startFrame}
          durationInFrames={frames}
          premountFor={fps * 2}
        >
          <ChunkRenderer chunk={chunk} fps={fps} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
