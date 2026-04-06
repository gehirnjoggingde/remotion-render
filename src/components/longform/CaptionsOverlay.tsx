import { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { parseSrt, createTikTokStyleCaptions } from '@remotion/captions';
import type { TikTokPage } from '@remotion/captions';

// How many ms of captions appear on screen at once
const SWITCH_MS = 2000;

interface CaptionsOverlayProps {
  srtContent: string;
  // Offset in ms — use this when the chunk starts partway through the full video
  offsetMs?: number;
}

const CaptionPage: React.FC<{ page: TikTokPage }> = ({ page }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentMs = (frame / fps) * 1000;
  const absoluteMs = page.startMs + currentMs;

  return (
    <div
      style={{
        fontSize: 52,
        fontWeight: 800,
        fontFamily: 'Inter, Arial, sans-serif',
        color: '#ffffff',
        textShadow: [
          '-2px -2px 0 #000',
          ' 2px -2px 0 #000',
          '-2px  2px 0 #000',
          ' 2px  2px 0 #000',
          '0 3px 8px rgba(0,0,0,0.8)',
        ].join(', '),
        lineHeight: 1.2,
        maxWidth: '85%',
        textAlign: 'center',
        whiteSpace: 'pre-wrap',
      }}
    >
      {page.tokens.map((token) => {
        const isActive = token.fromMs <= absoluteMs && token.toMs > absoluteMs;
        return (
          <span
            key={token.fromMs}
            style={{
              color: isActive ? '#FFE600' : '#ffffff',
              transition: 'color 0.05s',
            }}
          >
            {token.text}
          </span>
        );
      })}
    </div>
  );
};

export const CaptionsOverlay: React.FC<CaptionsOverlayProps> = ({ srtContent, offsetMs = 0 }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();

  const pages = useMemo(() => {
    if (!srtContent?.trim()) return [];
    try {
      const { captions } = parseSrt({ input: srtContent });
      const { pages: p } = createTikTokStyleCaptions({
        captions,
        combineTokensWithinMilliseconds: SWITCH_MS,
      });
      return p;
    } catch {
      return [];
    }
  }, [srtContent]);

  const currentMs = (frame / fps) * 1000 + offsetMs;

  // Find active page
  const activePage = useMemo(() => {
    let found = null;
    for (const p of pages) {
      if (p.startMs <= currentMs) found = p;
    }
    return found;
  }, [pages, currentMs]);

  if (!activePage) return null;

  const nextPage = pages[pages.indexOf(activePage) + 1];
  const pageEndMs = nextPage ? nextPage.startMs : activePage.startMs + SWITCH_MS;

  if (currentMs > pageEndMs) return null;

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: 80,
        pointerEvents: 'none',
      }}
    >
      <CaptionPage page={activePage} />
    </AbsoluteFill>
  );
};
