"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus, Search, BookText, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { formatRelativeTime, formatWordCount } from "@/lib/format";
import { CardGridSkeleton, ErrorState, EmptyState } from "@/components/shared/ui-bits";
import type { Project } from "@/lib/types";

const GENRES = ["Fantasy", "Science fiction", "Mystery", "Romance", "Horror", "Historical", "Literary", "Other"];

export default function ProjectsPage() {
  const authReady = useAuthGuard();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  async function loadProjects() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<Project[]>("/projects");
      setProjects(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load your universes right now."));
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => p.title.toLowerCase().includes(q) || p.genre?.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }, [projects, query]);

  if (!authReady) return null;

  return (
    <AppShell title="Projects" description="Every universe you're building, in one place.">
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search universes…"
              className="pl-9"
              aria-label="Search universes"
            />
          </div>
          <Button onClick={() => setWizardOpen(true)} className="shrink-0">
            <Plus className="mr-2 h-4 w-4" />
            New universe
          </Button>
        </div>

        {loading ? (
          <CardGridSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={loadProjects} />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No universes yet"
            description="Start your first one — you can always add characters, lore, and chapters later."
            action={
              <Button size="sm" onClick={() => setWizardOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New universe
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState title="No matches" description={`Nothing in your universes matches "${query}".`} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((project) => (
              <Link
                key={project.id}
                href="/projects"
                className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex h-32 items-center justify-center bg-muted">
                  {project.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={project.coverUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <BookText className="h-8 w-8 text-muted-foreground/50" />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-[family-name:var(--font-display)] font-semibold leading-snug">{project.title}</h3>
                    {project.genre && (
                      <Badge variant="secondary" className="shrink-0">
                        {project.genre}
                      </Badge>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{project.description}</p>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <Badge variant="outline">{formatWordCount(project.wordCount)}</Badge>
                    <span className="text-xs text-muted-foreground">Updated {formatRelativeTime(project.updatedAt)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <NewUniverseWizard open={wizardOpen} onOpenChange={setWizardOpen} onCreated={(project) => setProjects((prev) => [project, ...prev])} />
    </AppShell>
  );
}

function NewUniverseWizard({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (project: Project) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setStep(1);
    setTitle("");
    setGenre("");
    setDescription("");
    setError(null);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await api.post<Project>("/projects", { title, genre, description });
      onCreated(data);
      onOpenChange(false);
      reset();
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't create the universe. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New universe</DialogTitle>
          <DialogDescription>
            Step {step} of 2 — {step === 1 ? "name it" : "describe it"}.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        {step === 1 ? (
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="universe-title">Title</Label>
              <Input
                id="universe-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="The Ashfall Chronicles"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="universe-genre">Genre</Label>
              <Select value={genre} onValueChange={(value) => setGenre(value ?? "")}>
                <SelectTrigger id="universe-genre">
                  <SelectValue placeholder="Choose a genre" />
                </SelectTrigger>
                <SelectContent>
                  {GENRES.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="universe-description">What's it about?</Label>
              <Textarea
                id="universe-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="A one- or two-sentence premise — you can expand it in the Story Bible later."
                rows={4}
              />
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          {step === 2 ? (
            <Button type="button" variant="ghost" onClick={() => setStep(1)}>
              <ChevronLeft className="mr-1 h-4 w-4" />
              Back
            </Button>
          ) : (
            <span />
          )}
          {step === 1 ? (
            <Button type="button" onClick={() => setStep(2)} disabled={!title.trim()}>
              Next
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" onClick={handleCreate} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitting ? "Creating…" : "Create universe"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
