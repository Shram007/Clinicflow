import { useEffect, useState } from "react";
import { Link } from "react-router";

import { formatDate } from "@/components/NoteView";
import { listVisits } from "@/lib/api";
import type { VisitSummary } from "@/lib/types";

export function Visits() {
  const [visits, setVisits] = useState<VisitSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    listVisits().then(
      (list) => setVisits([...list].reverse()),
      () => setFailed(true),
    );
  }, []);

  return (
    <>
      <h1 className="gradient-text w-fit text-3xl font-bold tracking-tight sm:text-4xl">Visits</h1>
      {failed && (
        <p role="alert" className="mt-6 text-destructive">
          The visits couldn't be loaded. Reload the page to try again.
        </p>
      )}
      {!visits && !failed && <p className="mt-6 text-muted-foreground">Loading…</p>}
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {visits?.map(({ id, title, date, summary }) => (
          <li key={id}>
            <Link
              to={`/visits/${id}`}
              className="card-shadow block h-full rounded-lg border bg-card p-5 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <h2 className="text-lg font-semibold leading-snug">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{formatDate(date)}</p>
              <p className="mt-3 leading-relaxed">{summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
