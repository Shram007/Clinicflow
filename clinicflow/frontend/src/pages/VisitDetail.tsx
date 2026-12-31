import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { NoteView } from "@/components/NoteView";
import { getVisit, NotFoundError } from "@/lib/api";
import type { Visit } from "@/lib/types";

export function VisitDetail() {
  const { id = "" } = useParams();
  const [visit, setVisit] = useState<Visit | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    getVisit(id).then(setVisit, (error) =>
      setProblem(
        error instanceof NotFoundError
          ? "This visit isn't here any more. Demo visits last until you close the tab."
          : "The visit couldn't be loaded. Reload the page to try again.",
      ),
    );
  }, [id]);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/visits"
        className="mb-4 inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> All visits
      </Link>
      {problem && <p role="alert">{problem}</p>}
      {visit && <NoteView visit={visit} as="h1" />}
    </div>
  );
}
