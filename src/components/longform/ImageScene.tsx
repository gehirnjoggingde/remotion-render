import { AbsoluteFill, Img, interpolate, useCurrentFrame } from 'remotion';

// 6 alternating Ken Burns motions: zoom in/out + 4 pan directions
const MOTIONS = [
  { scaleFrom: 1.0,  scaleTo: 1.06, xFrom:  0,  xTo:  0,  yFrom:  0,  yTo:  0  }, // zoom in
  { scaleFrom: 1.06, scaleTo: 1.0,  xFrom:  0,  xTo:  0,  yFrom:  0,  yTo:  0  }, // zoom out
  { scaleFrom: 1.04, scaleTo: 1.04, xFrom: -2,  xTo:  2,  yFrom:  0,  yTo:  0  }, // pan right
  { scaleFrom: 1.04, scaleTo: 1.04, xFrom:  2,  xTo: -2,  yFrom:  0,  yTo:  0  }, // pan left
  { scaleFrom: 1.02, scaleTo: 1.06, xFrom:  0,  xTo:  0,  yFrom: -2,  yTo:  2  }, // pan down + zoom
  { scaleFrom: 1.06, scaleTo: 1.02, xFrom:  0,  xTo:  0,  yFrom:  2,  yTo: -2  }, // pan up + zoom out
];

interface ImageSceneProps {
  src: string;
  motionIndex: number;
  durationInFrames: number;
}

export const ImageScene: React.FC<ImageSceneProps> = ({ src, motionIndex, durationInFrames }) => {
  const frame = useCurrentFrame();
  const motion = MOTIONS[motionIndex % MOTIONS.length];
  const progress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const scale = interpolate(progress, [0, 1], [motion.scaleFrom, motion.scaleTo]);
  const x     = interpolate(progress, [0, 1], [motion.xFrom,    motion.xTo]);
  const y     = interpolate(progress, [0, 1], [motion.yFrom,    motion.yTo]);

  // Fade in first 8 frames, fade out last 8 frames
  const FADE = 8;
  const opacity = interpolate(
    frame,
    [0, FADE, durationInFrames - FADE, durationInFrames],
    [0, 1,    1,                       0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ overflow: 'hidden', opacity }}>
      <Img
        src={src}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale}) translate(${x}%, ${y}%)`,
          transformOrigin: 'center center',
        }}
      />
    </AbsoluteFill>
  );
};
