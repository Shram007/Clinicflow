import { makeDemoNote } from "./demoNote";
import type { Visit, VisitSummary } from "./types";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

/** "ai" uses the backend and its models. "demo" runs entirely in this browser. */
export type Mode = "ai" | "demo";

let mode: Promise<Mode> | undefined;

export function getMode(): Promise<Mode> {
  mode ??= fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(4000) })
    .then((res) => (res.ok ? res.json() : null))
    .then((health): Mode => (health?.ai === true ? "ai" : "demo"))
    .catch((): Mode => "demo");
  return mode;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (res.status === 404) throw new NotFoundError();
  if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  return res.json();
}

export class NotFoundError extends Error {}

export async function listVisits(): Promise<VisitSummary[]> {
  return (await getMode()) === "ai" ? request("/api/visits") : demoVisits();
}

export async function getVisit(id: string): Promise<Visit> {
  if ((await getMode()) === "ai") return request(`/api/visits/${encodeURIComponent(id)}`);
  const visit = demoVisits().find((v) => String(v.id) === id);
  if (!visit) throw new NotFoundError();
  return visit;
}

export async function createVisit(transcript: string): Promise<Visit> {
  if ((await getMode()) === "ai") {
    return request("/api/visits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
    });
  }
  const visits = demoVisits();
  const visit: Visit = {
    ...makeDemoNote(transcript),
    id: Math.max(...visits.map((v) => v.id)) + 1,
    date: new Date().toLocaleDateString("en-CA"), // local date as YYYY-MM-DD
  };
  sessionStorage.setItem(DEMO_KEY, JSON.stringify([...visits, visit]));
  return visit;
}

export async function transcribe(recording: Blob): Promise<string> {
  const form = new FormData();
  const ext = recording.type.includes("mp4") ? "mp4" : recording.type.includes("ogg") ? "ogg" : "webm";
  form.append("file", recording, `recording.${ext}`);
  const { transcript } = await request<{ transcript: string }>("/api/voice/upload", { method: "POST", body: form });
  return transcript;
}

/* Demo visits last until the tab is closed. */

const DEMO_KEY = "clinicflow-demo-visits";

const FIRST_VISIT: Visit = {
  id: 1,
  title: "Chest pain consultation",
  date: "2025-11-28",
  summary: "Possible GERD vs anxiety-related chest discomfort.",
  subjective: "Patient reports intermittent chest tightness for 3 days.",
  objective: "Vitals stable. Normal ECG in clinic.",
  assessment: "Likely non-cardiac chest pain, rule out GERD.",
  plan: "Start PPI trial, follow-up in 2 weeks, ER precautions explained.",
};

function demoVisits(): Visit[] {
  const saved = sessionStorage.getItem(DEMO_KEY);
  return saved ? JSON.parse(saved) : [FIRST_VISIT];
}
