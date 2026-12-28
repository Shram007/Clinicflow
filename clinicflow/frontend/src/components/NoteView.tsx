import { Square, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useReadAloud } from "@/lib/hooks";
import type { Visit } from "@/lib/types";

const SECTIONS = ["subjective", "objective", "assessment", "plan"] as const;
const LABELS = { subjective: "Subjective", objective: "Objective", assessment: "Assessment", plan: "Plan" };

export function NoteView({ visit, as: Heading = "h2" }: { visit: Visit; as?: "h1" | "h2" }) {
  const voice = useReadAloud();

  const readAloud = () =>
    voice.read([
      `${visit.title}.`,
      ...SECTIONS.filter((key) => visit[key]).map((key) => `${LABELS[key]}: ${visit[key]}`),
    ]);

  return (
    <article className="card-shadow rounded-lg border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Heading className="text-xl font-semibold leading-snug">{visit.title}</Heading>
          <p className="mt-1 text-sm text-muted-foreground">{formatDate(visit.date)}</p>
        </div>
        {voice.supported && (
          <Button variant="outline" onClick={voice.speaking ? voice.stop : readAloud}>
            {voice.speaking ? <Square aria-hidden /> : <Volume2 aria-hidden />}
            {voice.speaking ? "Stop" : "Read aloud"}
          </Button>
        )}
      </div>

      {voice.error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          This browser has no voice installed, so it can't read the note aloud.
        </p>
      )}
      {visit.fallback && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          The model's reply couldn't be used, so this is your dictation unchanged.
        </p>
      )}

      <dl className="mt-5 space-y-5">
        {SECTIONS.map((key) => (
          <div key={key} className="flex gap-4">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary font-bold text-secondary-foreground"
            >
              {LABELS[key][0]}
            </span>
            <div className="min-w-0">
              <dt className="text-sm font-semibold text-muted-foreground">{LABELS[key]}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap break-words leading-relaxed">
                {visit[key] || <span className="text-muted-foreground">Nothing dictated</span>}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </article>
  );
}

export function formatDate(date: string): string {
  return new Date(`${date}T00:00`).toLocaleDateString("en-US", { dateStyle: "medium" });
}
