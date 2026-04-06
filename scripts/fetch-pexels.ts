/**
 * fetch-pexels.ts
 * Downloads portrait video clips from Pexels for a given set of keywords.
 * Usage: called by generate.ts automatically.
 */

import * as fs from "fs";
import * as path from "path";
import * as https from "https";
import * as http from "http";

// Read directly from .env to override Windows system empty-string vars
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
{
  const envPath = resolve(dirname(fileURLToPath(import.meta.url)), "../.env");
  try {
    for (const line of readFileSync(envPath, "utf-8").split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq === -1) continue;
      process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    }
  } catch { /* no .env */ }
}

const PEXELS_API_KEY = process.env.PEXELS_API_KEY!;
const PUBLIC_DIR = path.join(process.cwd(), "public");

// ─── Types ────────────────────────────────────────────────────────────────────

interface PexelsVideoFile {
  link: string;
  quality: string;
  width: number;
  height: number;
}

interface PexelsVideo {
  id: number;
  duration: number;
  video_files: PexelsVideoFile[];
}

interface PexelsResponse {
  videos: PexelsVideo[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const protocol = url.startsWith("https") ? https : http;

    protocol
      .get(url, (response) => {
        // Follow redirects
        if (response.statusCode === 301 || response.statusCode === 302) {
          file.close();
          return downloadFile(response.headers.location!, dest)
            .then(resolve)
            .catch(reject);
        }
        response.pipe(file);
        file.on("finish", () => file.close(() => resolve()));
      })
      .on("error", (err) => {
        fs.unlink(dest, () => {});
        reject(err);
      });
  });
}

function pickBestFile(files: PexelsVideoFile[]): PexelsVideoFile | null {
  // Prefer HD portrait (height > width), fallback to any HD
  const portrait = files.filter((f) => f.height > f.width && f.height >= 720);
  if (portrait.length > 0) {
    return portrait.sort((a, b) => b.height - a.height)[0];
  }
  const hd = files.filter((f) => f.quality === "hd" || f.height >= 720);
  return hd[0] ?? files[0] ?? null;
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Fetches `count` Pexels clips for the given keywords and saves them to
 * public/clips/{questionId}/clip-{n}.mp4
 *
 * Returns array of paths relative to public/ (for staticFile() in Remotion)
 */
export async function fetchClipsForQuestion(
  questionId: string,
  keywords: string[],
  count: number = 5,
): Promise<string[]> {
  if (!PEXELS_API_KEY) {
    console.warn("⚠️  PEXELS_API_KEY not set — skipping clip download");
    return [];
  }

  const clipDir = path.join(PUBLIC_DIR, "clips", questionId);
  fs.mkdirSync(clipDir, { recursive: true });

  const query = keywords.slice(0, 3).join(" ");
  const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=${count + 3}&orientation=portrait&size=medium`;

  const response = await fetch(url, {
    headers: { Authorization: PEXELS_API_KEY },
  });

  if (!response.ok) {
    console.error(`Pexels API error: ${response.status} for query "${query}"`);
    return [];
  }

  const data = (await response.json()) as PexelsResponse;
  const videos = data.videos ?? [];

  const paths: string[] = [];
  let clipIndex = 0;

  for (const video of videos) {
    if (clipIndex >= count) break;

    const best = pickBestFile(video.video_files);
    if (!best) continue;

    const dest = path.join(clipDir, `clip-${clipIndex}.mp4`);
    const relativePath = `clips/${questionId}/clip-${clipIndex}.mp4`;

    // Skip if already downloaded
    if (fs.existsSync(dest)) {
      console.log(`  ✓ clip-${clipIndex}.mp4 already cached`);
      paths.push(relativePath);
      clipIndex++;
      continue;
    }

    try {
      process.stdout.write(`  ↓ clip-${clipIndex}.mp4 (${best.width}×${best.height})...`);
      await downloadFile(best.link, dest);
      console.log(" done");
      paths.push(relativePath);
      clipIndex++;
    } catch (err) {
      console.error(`  ✗ failed: ${err}`);
    }
  }

  if (paths.length < count) {
    console.warn(`  ⚠️  only got ${paths.length}/${count} clips for "${query}"`);
  }

  return paths;
}
