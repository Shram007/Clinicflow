import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { NoteView } from "@/components/NoteView";
import { Button } from "@/components/ui/button";
import { createVisit, transcribe } from "@/lib/api";
import { useMode, useRecorder } from "@/lib/hooks";
import { SAMPLES } from "@/lib/samples";
import type { Visit } from "@/lib/types";

export function NewNote() {
  const mode = useMode();
  const [transcript, setTranscript] = useState("");
  const [visit, setVisit] = useState<Visit | null>(null);
  const [busy, setBusy] = useState<"transcribing" | "writing" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const result = useRef<HTMLDivElement>(null);

  const recorder = useRecorder(async (recording) => {
    setBusy("transcribing");
    setError(null);
    try {
      setTranscript(await transcribe(recording));
    } catch {
      setError("The recording couldn't be transcribed. Try again, or type the dictation.");
    } finally {
      setBusy(null);
    }
  });

  const makeNote = async () => {
    setBusy("writing");
    setError(null);
    try {
      setVisit(await createVisit(transcript.trim()));
    } catch {
      setError("The note couldn't be made. Your dictation is still here, so try again.");
    } finally {
      setBusy(null);
    }
  };

  // On a phone the note opens below the dictation, so move there.
  useEffect(() => {
    if (visit) result.current?.focus();
  }, [visit]);

  const problem = error ?? recorder.error;

  return (
    <>
      <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
        <span className="gradient-text">Voice note in, SOAP note out</span>
      </h1>
      <p className="mt-2 min-h-14 max-w-2xl text-lg text-muted-foreground">
        {mode === "ai" && "Record a dictation, or type it."}
        {mode === "demo" &&
          "Pick a made-up dictation, or type your own. This demo sorts it with simple rules in your browser, not the AI model."}
      </p>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <form
          className="card-shadow rounded-lg border bg-card p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            makeNote();
          }}
        >
          <label htmlFor="dictation" className="text-xl font-semibold">
            Dictation
          </label>
          <div role="group" aria-label="Made-up dictations" className="mt-3 flex flex-wrap gap-2">
            {SAMPLES.map(({ name, transcript: text }) => (
              <Button
                key={name}
                variant="outline"
                className="rounded-full aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
                aria-pressed={transcript === text}
                onClick={() => setTranscript(text)}
              >
                {name}
              </Button>
            ))}
          </div>
          <textarea
            id="dictation"
            className="mt-4 block h-56 w-full resize-y rounded-md border bg-background p-3 leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            maxLength={20000}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
          {problem && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {problem}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button type="submit" className="flex-1 sm:flex-none" disabled={!transcript.trim() || !!busy || recorder.recording}>
              {busy === "writing" ? "Making the note…" : "Make the note"}
            </Button>
            {mode === "ai" &&
              (recorder.recording ? (
                <Button variant="destructive" onClick={recorder.stop}>
                  <Square aria-hidden /> Stop recording
                </Button>
              ) : (
                <Button variant="outline" onClick={recorder.start} disabled={!!busy}>
                  <Mic aria-hidden /> {busy === "transcribing" ? "Transcribing…" : "Record"}
                </Button>
              ))}
          </div>
        </form>

        <div ref={result} tabIndex={-1} aria-label="SOAP note" role="region" className="scroll-mt-20 focus:outline-none">
          {visit ? (
            <NoteView key={visit.id} visit={visit} />
          ) : (
            <p className="hidden min-h-[27rem] place-items-center rounded-lg border border-dashed text-muted-foreground lg:grid">
              The note appears here.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
