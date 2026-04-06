import { AbsoluteFill, Series } from 'remotion';
import { Audio } from '@remotion/media';
import { ImageScene } from './ImageScene';
import { VideoScene } from './VideoScene';
import { CaptionsOverlay } from './CaptionsOverlay';

export interface Clip {
  url: string;
  durationSeconds: number;
  isVideo: boolean; // true = AI video clip, false = still image
}

export interface ChunkData {
  chunkNumber: number;
  voiceoverUrl: string;
  durationSeconds: number;
  clips: Clip[];
  captionsSrt: string;
}

interface ChunkRendererProps {
  chunk: ChunkData;
  fps: number;
}

export const ChunkRenderer: React.FC<ChunkRendererProps> = ({ chunk, fps }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {/* Voiceover audio — drives the entire chunk */}
      <Audio src={chunk.voiceoverUrl} />

      {/* Visual clips — images (Ken Burns) or video clips */}
      <Series>
        {chunk.clips.map((clip, i) => {
          const clipFrames = Math.round(clip.durationSeconds * fps);
          if (clipFrames <= 0) return null;
          return (
            <Series.Sequence key={i} durationInFrames={clipFrames}>
              {clip.isVideo ? (
                <VideoScene
                  src={clip.url}
                  durationInFrames={clipFrames}
                  muted
                />
              ) : (
                <ImageScene
                  src={clip.url}
                  motionIndex={i}
                  durationInFrames={clipFrames}
                />
              )}
            </Series.Sequence>
          );
        })}
      </Series>

      {/* Captions overlay */}
      {chunk.captionsSrt ? (
        <CaptionsOverlay srtContent={chunk.captionsSrt} />
      ) : null}
    </AbsoluteFill>
  );
};
