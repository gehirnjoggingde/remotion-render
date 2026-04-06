#!/usr/bin/env node
/**
 * generate.ts — Full automation pipeline
 *
 * Usage:
 *   ANTHROPIC_API_KEY=... PEXELS_API_KEY=... node --experimental-strip-types scripts/generate.ts "Weltall und Astronomie"
 *
 * What it does:
 *   1. Claude generates 7 quiz questions about the topic
 *   2. Pexels fetches 5 portrait video clips per question (in parallel)
 *   3. Writes props JSON to temp file
 *   4. Remotion renders the MP4
 */

// Load .env manually so Windows system empty-string vars get overridden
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
  } catch { /* no .env file */ }
}

import Anthropic from "@anthropic-ai/sdk";
import * as fs from "fs";
import * as path from "path";
import * as child_process from "child_process";
import { fetchClipsForQuestion } from "./fetch-pexels.ts";
import type { VideoProps, Question } from "../src/schema.ts";

// ─── Config ───────────────────────────────────────────────────────────────────

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY!;
const OUTPUT_DIR = path.join(process.cwd(), "output");

const COLOR_SCHEMES = ["blue", "purple", "orange", "green", "red"] as const;
const CATEGORIES = ["science", "history", "geography", "math", "language", "general"] as const;

// ─── Step 1: Generate questions with Claude ───────────────────────────────────

async function generateQuestions(topic: string): Promise<Question[]> {
  console.log(`\n🧠 Generating questions about "${topic}"...`);

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: `Du bist ein Experte für Quiz-Content auf TikTok/YouTube Shorts für den Kanal "Gehirnjogging".

Erstelle 7 Quiz-Fragen zum Thema: "${topic}"

Anforderungen:
- Mittelschwere Fragen (nicht zu einfach, nicht zu schwer)
- Antwort max. 3 Wörter
- Kurze, klare Erklärung (1 Satz)
- 3-5 englische Keywords für passende Hintergrundvideos (Pexels)
- Mischung aus Fakten, Rätseln und Wissensfragen

Antworte NUR mit validem JSON in diesem Format:
{
  "questions": [
    {
      "id": "q1",
      "question": "Frage hier?",
      "answer": "Antwort",
      "explanation": "Kurze Erklärung.",
      "keywords": ["keyword1", "keyword2", "keyword3"]
    }
  ]
}`,
      },
    ],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";

  // Extract JSON from response
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("Claude returned no valid JSON");
  }

  const parsed = JSON.parse(jsonMatch[0]) as { questions: Question[] };
  console.log(`✓ Generated ${parsed.questions.length} questions`);
  return parsed.questions;
}

// ─── Step 2: Fetch clips for all questions ────────────────────────────────────

async function fetchAllClips(questions: Question[]): Promise<Question[]> {
  console.log("\n🎬 Fetching video clips from Pexels...");

  // Fetch clips for each question in parallel (max 3 concurrent)
  const CONCURRENCY = 3;
  const withClips = [...questions];

  for (let i = 0; i < questions.length; i += CONCURRENCY) {
    const batch = questions.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (q) => {
        console.log(`\n[${q.id}] "${q.question.slice(0, 40)}..."`);
        const clips = await fetchClipsForQuestion(q.id, q.keywords, 5);
        return { ...q, clips };
      }),
    );
    results.forEach((r, j) => {
      withClips[i + j] = r;
    });
  }

  return withClips;
}

// ─── Step 3: Build VideoProps ────────────────────────────────────────────────

function buildVideoProps(
  topic: string,
  questions: Question[],
): VideoProps {
  // Random color scheme and category based on topic
  const colorScheme =
    COLOR_SCHEMES[Math.floor(Math.random() * COLOR_SCHEMES.length)];

  return {
    type: "rapid-fire",
    hook: `${questions.length} Fragen über ${topic} 🧠`,
    questions,
    colorScheme,
    category: "general",
    outroText: "Folge für täglich neue Rätsel! 🧠",
  };
}

// ─── Step 4: Render with Remotion ────────────────────────────────────────────

function renderVideo(props: VideoProps, outputFile: string): void {
  console.log("\n🎥 Rendering video...");

  const tempPropsFile = path.join(process.cwd(), ".temp-props.json");
  fs.writeFileSync(tempPropsFile, JSON.stringify(props, null, 2));

  const isWindows = process.platform === "win32";
  const npx = isWindows ? "npx.cmd" : "npx";
  const cmd = `${npx} remotion render RapidFire "${outputFile}" --props="${tempPropsFile}"`;
  console.log(`  Running: ${cmd}`);

  child_process.execSync(cmd, { stdio: "inherit", shell: true });
  fs.unlinkSync(tempPropsFile);

  console.log(`\n✅ Done! Video saved to: ${outputFile}`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const topic = process.argv[2];
  if (!topic) {
    console.error("Usage: node --experimental-strip-types scripts/generate.ts <topic>");
    console.error('Example: node --experimental-strip-types scripts/generate.ts "Weltall"');
    process.exit(1);
  }

  if (!ANTHROPIC_API_KEY) {
    console.error("❌ Missing ANTHROPIC_API_KEY environment variable");
    process.exit(1);
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const safeTopicName = topic.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 30);
  const outputFile = path.join(OUTPUT_DIR, `${safeTopicName}_${timestamp}.mp4`);

  try {
    // 1. Generate questions
    const questions = await generateQuestions(topic);

    // 2. Fetch Pexels clips
    const questionsWithClips = await fetchAllClips(questions);

    // 3. Build props
    const props = buildVideoProps(topic, questionsWithClips);

    // 4. Render
    renderVideo(props, outputFile);
  } catch (err) {
    console.error("❌ Error:", err);
    process.exit(1);
  }
}

main();
