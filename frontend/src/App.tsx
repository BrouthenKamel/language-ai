import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Shell } from "@/features/shell/Shell";
import { ToastProvider } from "@/features/shell/Toasts";
import { ErrorBoundary } from "@/features/shell/ErrorBoundary";

const qc = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false } },
});

const L = <T extends { default: React.ComponentType }>(f: () => Promise<T>) => lazy(f);
const Today = L(() => import("@/routes/Today"));
const Explore = L(() => import("@/routes/Explore"));
const Theme = L(() => import("@/routes/Theme"));
const Pack = L(() => import("@/routes/Pack"));
const Concept = L(() => import("@/routes/Concept"));
const Study = L(() => import("@/routes/Study"));
const Triage = L(() => import("@/routes/Triage"));
const Scenarios = L(() => import("@/routes/Scenarios"));
const ScenarioPlay = L(() => import("@/routes/ScenarioPlayer"));
const Drills = L(() => import("@/routes/Drills"));
const Drill = L(() => import("@/routes/Drill"));
const Parallel = L(() => import("@/routes/Parallel"));
const Lab = L(() => import("@/routes/Lab"));
const Progress = L(() => import("@/routes/Progress"));
const Settings = L(() => import("@/routes/Settings"));
const More = L(() => import("@/routes/More"));
const NotFound = L(() => import("@/routes/NotFound"));

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Shell />}>
                <Route index element={<Today />} />
                <Route path="explore" element={<Explore />} />
                <Route path="theme/:id" element={<Theme />} />
                <Route path="pack/:id" element={<Pack />} />
                <Route path="concept/:id" element={<Concept />} />
                <Route path="study" element={<Study />} />
                <Route path="triage" element={<Triage />} />
                <Route path="scenarios" element={<Scenarios />} />
                <Route path="scenarios/:id" element={<Scenarios />} />
                <Route path="scenarios/:id/play" element={<ScenarioPlay />} />
                <Route path="drills" element={<Drills />} />
                <Route path="drills/:kind" element={<Drill />} />
                <Route path="lab" element={<Lab />} />
                <Route path="lab/:section" element={<Lab />} />
                <Route path="lab/rules/:id" element={<Lab />} />
                <Route path="parallel" element={<Parallel />} />
                <Route path="progress" element={<Progress />} />
                <Route path="settings" element={<Settings />} />
                <Route path="more" element={<More />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
