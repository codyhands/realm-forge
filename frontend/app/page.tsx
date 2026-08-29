"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderOpen, BookText, Images as ImagesIcon, Timer, ArrowRight, PlayCircle } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { formatNumber, formatRelativeTime, formatWordCount } from "@/lib/format";
import { StatCardsSkeleton, ListRowsSkeleton, ErrorState, EmptyState } from "@/components/shared/ui-bits";
import type { DashboardData, Project } from "@/lib/types"

export default function DashboardPage() {
  const authReady = useAuthGuard();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<DashboardData>("/dashboard");
      setData(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load your dashboard right now."));
    } finally {
      setLoading(false);
    }
  }

  if (!authReady) return null;

  const statCards = data
    ? [
        { label: "Projects", value: formatNumber(data.stats.projects), icon: FolderOpen },
        { label: "Words written", value: formatNumber(data.stats.words), icon: BookText },
        { label: "Images generated", value: formatNumber(data.stats.images), icon: ImagesIcon },
        { label: "Writing sessions", value: formatNumber(data.stats.sessions), icon: Timer },
      ]
    : [];

  return (
    <AppShell title="Dashboard" description="Your realm, at a glance.">
      <div className="space-y-8">
        {data?.lastProject && (
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Continue where you left off</p>
              <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl font-semibold">{data.lastProject.title}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Last scene: {data.lastProject.lastSceneTitle}</p>
            </div>
            <Link
  href={`/editor/${data.lastProject.lastSceneId}`}
  className="inline-flex h-10 shrink-0 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-all hover:bg-primary/90"
>
  <PlayCircle className="mr-2 h-4 w-4" />
  Quick continue
</Link>
          </div>
        )}

        <section>
          {loading ? (
            <StatCardsSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={loadDashboard} />
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {statCards.map((card) => (
                <div key={card.label} className="rounded-lg border border-border bg-card p-5">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <card.icon className="h-4 w-4" />
                    <span className="text-xs font-medium uppercase tracking-wide">{card.label}</span>
                  </div>
                  <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold">{card.value}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold">Recent projects</h2>
            <Link href="/projects" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <ListRowsSkeleton />
          ) : error ? null : data && data.recentProjects.length > 0 ? (
            <div className="space-y-2">
              {data.recentProjects.map((project: Project) => (
                <Link
                  key={project.id}
                  href="/projects"
                  className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-card/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
                    {project.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={project.coverUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <FolderOpen className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{project.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatWordCount(project.wordCount)} · updated {formatRelativeTime(project.updatedAt)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No projects yet"
              description="Create your first universe to start filling in its story bible, timeline, and chapters."
              action={
                <Link
  href="/projects"
  className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-xs transition-all hover:bg-primary/90"
>
  Create a universe
</Link>
              }
            />
          )}
        </section>
      </div>
    </AppShell>
  );
}
