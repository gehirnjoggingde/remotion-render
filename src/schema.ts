import { z } from "zod";

// ─── Color Schemes ────────────────────────────────────────────────────────────

export const COLOR_SCHEMES = {
  blue: {
    primary: "#3B82F6",
    bg: "#0D1B2A",
    accent: "#60A5FA",
    glow: "rgba(59,130,246,0.35)",
    correct: "#22C55E",
  },
  purple: {
    primary: "#A855F7",
    bg: "#130D1F",
    accent: "#C084FC",
    glow: "rgba(168,85,247,0.35)",
    correct: "#22C55E",
  },
  orange: {
    primary: "#F97316",
    bg: "#1A0E00",
    accent: "#FB923C",
    glow: "rgba(249,115,22,0.35)",
    correct: "#22C55E",
  },
  green: {
    primary: "#22C55E",
    bg: "#0A1A0E",
    accent: "#4ADE80",
    glow: "rgba(34,197,94,0.35)",
    correct: "#4ADE80",
  },
  red: {
    primary: "#EF4444",
    bg: "#1A0505",
    accent: "#F87171",
    glow: "rgba(239,68,68,0.35)",
    correct: "#22C55E",
  },
} as const;

// ─── Category Emoji ───────────────────────────────────────────────────────────

export const CATEGORY_EMOJI: Record<string, string> = {
  science: "🔬",
  history: "📜",
  geography: "🌍",
  math: "🧮",
  language: "📝",
  general: "🧠",
};

// ─── Zod Schemas ──────────────────────────────────────────────────────────────

export const QuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  explanation: z.string().optional(),
  keywords: z.array(z.string()),
  // Pexels clip paths relative to public/ — fetched by generate script
  clips: z.array(z.string()).optional(),
});

export const VideoPropsSchema = z.object({
  type: z.enum(["rapid-fire", "tension"]),
  hook: z.string(),
  questions: z.array(QuestionSchema),
  colorScheme: z.enum(["blue", "purple", "orange", "green", "red"]),
  category: z.enum(["science", "history", "geography", "math", "language", "general"]),
  backgroundVideoUrl: z.string().optional(),
  outroText: z.string().optional(),
});

// ─── TypeScript Types ─────────────────────────────────────────────────────────

export type VideoProps = z.infer<typeof VideoPropsSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type ColorScheme = z.infer<typeof VideoPropsSchema>["colorScheme"];
export type ColorConfig = (typeof COLOR_SCHEMES)[ColorScheme];

// ─── Timing Constants ─────────────────────────────────────────────────────────

export const FPS = 30;

export const RAPID_FIRE_TIMING = {
  hookSeconds: 3,
  questionSeconds: 8,    // per question
  outroSeconds: 2,
  // within each question block (in frames at 30fps):
  questionAppearFrames: 45,  // 1.5s to read question
  countdownStart: 45,        // countdown starts at frame 45
  countdownSeconds: 3,       // 3-2-1
  freezeFrames: 15,          // 0.5s freeze before reveal
  answerDurationFrames: 75,  // 2.5s answer visible
} as const;

export const TENSION_TIMING = {
  hookSeconds: 3,
  questionSeconds: 20,   // per question (longer countdown)
  outroSeconds: 2,
  questionAppearFrames: 90,  // 3s to read question
  countdownStart: 90,
  countdownSeconds: 10,
  freezeFrames: 30,          // 1s freeze
  answerDurationFrames: 150, // 5s answer visible
  transitionFrames: 30,      // 1s transition
} as const;

// ─── Default Props (for Remotion Studio preview) ─────────────────────────────

export const DEFAULT_RAPID_FIRE_PROPS: VideoProps = {
  type: "rapid-fire",
  hook: "7 Fragen. Wie viele schaffst du? 🧠",
  colorScheme: "purple",
  category: "general",
  outroText: "Folge für täglich neue Rätsel!",
  questions: [
    { id: "q1", question: "Wie viele Kontinente gibt es?", answer: "7", explanation: "Afrika, Amerika (Nord/Süd), Antarktis, Asien, Australien, Europa", keywords: ["world", "map"] },
    { id: "q2", question: "Was ist die Hauptstadt von Australien?", answer: "Canberra", explanation: "Nicht Sydney – Canberra wurde 1913 zur Hauptstadt", keywords: ["australia", "city"] },
    { id: "q3", question: "Wie viele Herzkammern hat der Mensch?", answer: "4", explanation: "2 Vorhöfe und 2 Herzkammern", keywords: ["heart", "anatomy"] },
    { id: "q4", question: "Welches Element hat das Kürzel 'Au'?", answer: "Gold", explanation: "Au kommt vom lateinischen 'Aurum'", keywords: ["chemistry", "gold"] },
    { id: "q5", question: "In welchem Jahr fiel die Berliner Mauer?", answer: "1989", explanation: "9. November 1989", keywords: ["berlin", "wall", "history"] },
    { id: "q6", question: "Wie viele Beine hat eine Spinne?", answer: "8", explanation: "Spinnen sind keine Insekten – sie haben 8 statt 6 Beine", keywords: ["spider", "insect"] },
    { id: "q7", question: "Was ist der schnellste Landtiere der Welt?", answer: "Gepard", explanation: "Bis zu 120 km/h – aber nur über kurze Strecken", keywords: ["cheetah", "animal", "speed"] },
  ],
};

export const DEFAULT_TENSION_PROPS: VideoProps = {
  type: "tension",
  hook: "Kannst du das lösen? 🤔",
  colorScheme: "blue",
  category: "math",
  outroText: "Folge für täglich neue Rätsel!",
  questions: [
    { id: "q1", question: "Ich habe Städte, aber keine Häuser. Ich habe Berge, aber keine Bäume. Ich habe Wasser, aber keine Fische. Was bin ich?", answer: "Eine Landkarte", explanation: "Eine Karte zeigt Symbole – keine echten Objekte", keywords: ["map", "riddle"] },
    { id: "q2", question: "Wenn 5 Maschinen 5 Minuten brauchen um 5 Teile herzustellen – wie lange brauchen 100 Maschinen für 100 Teile?", answer: "5 Minuten", explanation: "Jede Maschine braucht 5 Min für 1 Teil – 100 parallel = 5 Min", keywords: ["math", "logic"] },
  ],
};
