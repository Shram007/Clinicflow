import { Activity } from "lucide-react";
import { NavLink, Outlet, ScrollRestoration } from "react-router";

import { cn } from "@/lib/utils";

const LINKS = [
  { to: "/", label: "New note" },
  { to: "/visits", label: "Visits" },
];

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b bg-card/90 backdrop-blur-sm">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2 rounded-lg" aria-label="ClinicFlow, home">
            <span className="gradient-hero rounded-lg p-2">
              <Activity className="size-5 text-white" aria-hidden />
            </span>
            <span className="gradient-text text-xl font-bold">ClinicFlow</span>
          </NavLink>
          <div className="flex gap-1">
            {LINKS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:px-4",
                    isActive
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-6 text-sm text-muted-foreground sm:px-6">
        Made-up patients only, not for clinical use.{" "}
        <a className="underline underline-offset-4" href="https://github.com/Shram007/Clinicflow">
          See the code
        </a>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
