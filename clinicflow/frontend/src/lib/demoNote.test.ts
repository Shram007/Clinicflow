import { describe, expect, it } from "vitest";

import { makeDemoNote } from "./demoNote";
import { SAMPLES } from "./samples";

const words = (s: string) => s.toLowerCase().match(/[a-z0-9./]+/g) ?? [];

describe("makeDemoNote", () => {
  it.each(SAMPLES)("$name: fills every section and keeps every word", ({ transcript }) => {
    const note = makeDemoNote(transcript);
    const body = [note.subjective, note.objective, note.assessment, note.plan];
    expect(body.every(Boolean)).toBe(true);
    expect(words(body.join(" ")).sort()).toEqual(words(transcript).sort());
  });

  it("sorts the diabetes visit", () => {
    expect(makeDemoNote(SAMPLES[1].transcript)).toEqual({
      title: "Diabetes not at goal",
      subjective: "Follow-up for type 2 diabetes. She feels well and denies low sugars.",
      objective: "A1c 8.1, up from 7.4. BP 128/78.",
      assessment: "Diabetes not at goal.",
      plan: "Increase metformin from 500 to 1000 milligrams twice a day. Recheck A1c in three months.",
      summary: "Follow-up for type 2 diabetes. Increase metformin from 500 to 1000 milligrams twice a day.",
    });
  });

  it("follows spoken section labels", () => {
    const note = makeDemoNote("Cough for a week. Assessment: viral cough. Plan: honey and fluids. Lungs next time.");
    expect(note.assessment).toBe("Viral cough.");
    expect(note.plan).toBe("Honey and fluids. Lungs next time.");
  });

  it("leaves a section empty when nothing was said for it", () => {
    const note = makeDemoNote("Patient reports a 3-day headache.");
    expect(note.plan).toBe("");
    expect(note.title).toBe("Patient reports a 3-day headache");
  });
});
