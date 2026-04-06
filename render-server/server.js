/**
 * Remotion Render Server
 * ──────────────────────
 * n8n sends a POST /render with the video payload.
 * This server renders the Remotion "Longform" composition and
 * uploads the result to MinIO (S3-compatible), then returns the URL.
 *
 * Start: node render-server/server.js
 * Or via PM2: pm2 start render-server/server.js --name remotion-render
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express = require('express');
const { renderMedia, selectComposition } = require('@remotion/renderer');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');

const app = express();
app.use(express.json({ limit: '50mb' }));

// ── MinIO / S3 client ─────────────────────────────────────────────────────────
const s3 = new S3Client({
  endpoint: process.env.MINIO_ENDPOINT,         // e.g. http://your-vps:9000
  region: process.env.MINIO_REGION || 'us-east-1',
  credentials: {
    accessKeyId:     process.env.MINIO_ACCESS_KEY,
    secretAccessKey: process.env.MINIO_SECRET_KEY,
  },
  forcePathStyle: true, // required for MinIO
});

const BUCKET       = process.env.MINIO_BUCKET || 'videos';
const BUNDLE_PATH  = path.join(__dirname, '..', 'build'); // remotion bundle output
const PORT         = process.env.RENDER_SERVER_PORT || 3500;

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ ok: true }));

// ── POST /render ──────────────────────────────────────────────────────────────
/**
 * Body (JSON):
 * {
 *   "projectName": "My_Video_2026",
 *   "outputKey": "projects/my-video/final.mp4",  // MinIO path
 *   "chunks": [
 *     {
 *       "chunkNumber": 1,
 *       "voiceoverUrl": "http://minio.../chunk-1.mp3",
 *       "durationSeconds": 45.2,
 *       "clips": [
 *         { "url": "http://minio.../vid-1.mp4", "durationSeconds": 5.0, "isVideo": true },
 *         { "url": "http://minio.../img-2.jpg", "durationSeconds": 5.5, "isVideo": false }
 *       ],
 *       "captionsSrt": "1\n00:00:00,000 --> 00:00:02,500\nHello world\n\n..."
 *     }
 *   ]
 * }
 *
 * Response:
 * { "url": "http://minio.../projects/my-video/final.mp4", "durationSeconds": 612 }
 */
app.post('/render', async (req, res) => {
  const { projectName, outputKey, chunks } = req.body;

  if (!chunks || !Array.isArray(chunks) || chunks.length === 0) {
    return res.status(400).json({ error: 'chunks array is required' });
  }

  const key = outputKey || `renders/${projectName || crypto.randomUUID()}.mp4`;
  const tmpOutput = path.join(os.tmpdir(), `remotion-${Date.now()}.mp4`);

  console.log(`[Render] Starting: ${key} — ${chunks.length} chunk(s)`);

  try {
    // Check bundle exists (run `npm run build` first)
    if (!fs.existsSync(BUNDLE_PATH)) {
      return res.status(500).json({
        error: `Remotion bundle not found at ${BUNDLE_PATH}. Run: npm run build`,
      });
    }

    const inputProps = { chunks };

    // Select composition (this reads calculateMetadata to get the real duration)
    const composition = await selectComposition({
      serveUrl: BUNDLE_PATH,
      id: 'Longform',
      inputProps,
    });

    console.log(`[Render] Composition: ${composition.durationInFrames} frames @ ${composition.fps}fps`);

    // Find Chrome executable (Google Chrome or fallback)
    const chromePaths = [
      '/usr/bin/google-chrome-stable',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
    ];
    const browserExecutable = chromePaths.find(p => fs.existsSync(p)) || undefined;
    if (browserExecutable) console.log(`[Render] Browser: ${browserExecutable}`);

    // Render
    await renderMedia({
      composition,
      serveUrl: BUNDLE_PATH,
      codec: 'h264',
      outputLocation: tmpOutput,
      inputProps,
      ...(browserExecutable ? { browserExecutable } : {}),
      chromiumOptions: { disableWebSecurity: true }, // needed for cross-origin media URLs
      timeoutInMilliseconds: 30 * 60 * 1000, // 30min timeout
      onProgress: ({ progress }) => {
        if (Math.round(progress * 100) % 10 === 0) {
          console.log(`[Render] ${Math.round(progress * 100)}%`);
        }
      },
    });

    console.log(`[Render] Done. Uploading to MinIO: ${key}`);

    // Upload to MinIO
    const fileBuffer = fs.readFileSync(tmpOutput);
    await s3.send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: fileBuffer,
      ContentType: 'video/mp4',
    }));

    fs.unlinkSync(tmpOutput);

    const url = `${process.env.MINIO_PUBLIC_URL || process.env.MINIO_ENDPOINT}/${BUCKET}/${key}`;
    const totalSeconds = chunks.reduce((sum, c) => sum + c.durationSeconds, 0);

    console.log(`[Render] Uploaded: ${url}`);
    return res.json({ url, durationSeconds: Math.round(totalSeconds), key });

  } catch (err) {
    console.error('[Render] Error:', err.message);
    if (fs.existsSync(tmpOutput)) fs.unlinkSync(tmpOutput);
    return res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`[Render Server] Listening on port ${PORT}`);
  console.log(`[Render Server] Bundle path: ${BUNDLE_PATH}`);
  console.log(`[Render Server] MinIO: ${process.env.MINIO_ENDPOINT}`);
});
