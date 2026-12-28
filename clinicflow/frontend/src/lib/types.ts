export type SoapNote = {
  title: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  summary: string;
};

export type Visit = SoapNote & {
  id: number;
  date: string;
  /** The model's reply was unusable, so the note is the raw transcript. */
  fallback?: boolean;
};

export type VisitSummary = Pick<Visit, "id" | "title" | "date" | "summary">;
