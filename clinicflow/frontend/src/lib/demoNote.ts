import type { SoapNote } from "./types";

/**
 * The public demo's stand-in for the AI model. It sorts sentences into SOAP
 * sections by keyword and never adds a word that wasn't dictated.
 */

type Section = "subjective" | "objective" | "assessment" | "plan";

const LABEL = /^(subjective|objective|assessment|impression|diagnosis|plan)\s*[:,-]\s*/i;

const PLAN =
  /^(start|begin|continue|keep|stop|increase|decrease|switch|refer|follow[- ]?up (in|with)|return|come back|recheck|repeat|order|check|prescribe|advised?|recommend|counsel|encourage|schedule|see (me|her|him|them)|call|rest|ice|fluids|back to|will|plan to|let's|we'll|i'll|no imaging)\b|\b(as needed|twice a day|once a day|follow[- ]?up in)\b/i;

const ASSESSMENT =
  /\b(likely|probable|probably|suspect|suspected|consistent with|impression|diagnosis|diagnosed|rule out|at goal|well controlled|poorly controlled|sprain|strep pharyngitis|syndrome|infection|could be|not sure)\b/i;

const OBJECTIVE =
  /\b(bp|blood pressure|temp|temperature|heart rate|pulse|resp|sat|oxygen|exam|lungs|heart sounds|vitals|ekg|ecg|x-?ray|a1c|labs?|positive|negative|tender|tenderness|swelling|swollen|weight[- ]bear|bear weight|range of motion)\b|\b\d{2,3}\/\d{2,3}\b/i;

const REPORTED = /\b(reports?|denies|complains?|says|states|feels|history of|no history)\b/i;

const LABELS: Record<string, Section> = {
  subjective: "subjective",
  objective: "objective",
  assessment: "assessment",
  impression: "assessment",
  diagnosis: "assessment",
  plan: "plan",
};

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])(?<!\b(?:Dr|Mr|Mrs|Ms|vs)\.)\s/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function sectionOf(sentence: string, previous: Section): Section {
  if (PLAN.test(sentence)) return "plan";
  if (REPORTED.test(sentence)) return "subjective";
  if (ASSESSMENT.test(sentence)) return "assessment";
  if (OBJECTIVE.test(sentence)) return "objective";
  return previous === "plan" ? "plan" : "subjective";
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, text.lastIndexOf(" ", max))}…`;
}

export function makeDemoNote(transcript: string): SoapNote {
  const parts: Record<Section, string[]> = { subjective: [], objective: [], assessment: [], plan: [] };
  let current: Section = "subjective";
  let labeled = false;

  for (const sentence of sentences(transcript)) {
    const label = sentence.match(LABEL)?.[1]?.toLowerCase();
    if (label) {
      current = LABELS[label]!;
      labeled = true;
    } else if (!labeled) {
      current = sectionOf(sentence, current);
    }
    const text = label ? sentence.replace(LABEL, "") : sentence;
    if (text) parts[current].push(capitalize(text));
  }

  const lead = parts.assessment[0] ?? parts.subjective[0] ?? "Clinical visit";
  return {
    title: shorten(lead.replace(/[.!?]+$/, ""), 60),
    subjective: parts.subjective.join(" "),
    objective: parts.objective.join(" "),
    assessment: parts.assessment.join(" "),
    plan: parts.plan.join(" "),
    summary: shorten([parts.assessment[0] ?? parts.subjective[0], parts.plan[0]].filter(Boolean).join(" "), 200),
  };
}
