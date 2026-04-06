import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Video } from '@remotion/media';

interface VideoSceneProps {
  src: string;
  durationInFrames: number;
  muted?: boolean;
}

export const VideoScene: React.FC<VideoSceneProps> = ({ src, durationInFrames, muted = true }) => {
  const frame = useCurrentFrame();

  // Fade in first 6 frames, fade out last 6 frames
  const FADE = 6;
  const opacity = interpolate(
    frame,
    [0, FADE, durationInFrames - FADE, durationInFrames],
    [0, 1,    1,                       0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ opacity }}>
      <Video
        src={src}
        muted={muted}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    </AbsoluteFill>
  );
};
