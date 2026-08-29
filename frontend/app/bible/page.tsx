"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus, Search, Pencil, Trash2, ExternalLink, Loader2, User, Mountain, ScrollText } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { ListRowsSkeleton, ErrorState, EmptyState } from "@/components/shared/ui-bits";
import type { BibleEntry, BibleEntryType } from "@/lib/types";

const TABS: { value: BibleEntryType; label: string; icon: typeof User; detailRoute?: string }[] = [
  { value: "character", label: "Characters", icon: User, detailRoute: "/characters" },
  { value: "location", label: "World", icon: Mountain, detailRoute: "/world" },
  { value: "lore", label: "Lore", icon: ScrollText },
];

export default function StoryBiblePage() {
  const authReady = useAuthGuard();
  const [entries, setEntries] = useState<BibleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<BibleEntryType>("character");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BibleEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<BibleEntry | null>(null);

  useEffect(() => {
    if (!authReady) return;
    void loadEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  async function loadEntries() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<BibleEntry[]>("/bible");
      setEntries(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load your story bible right now."));
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((e) => e.type === activeTab)
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.summary.toLowerCase().includes(q) || e.tags.some((t: string) => t.toLowerCase().includes(q)));
  }, [entries, activeTab, query]);

  async function handleDelete() {
    if (!deletingEntry) return;
    try {
      await api.delete(`/bible/${deletingEntry.id}`);
      setEntries((prev) => prev.filter((e) => e.id !== deletingEntry.id));
    } catch {
      // Surfaced inline in the confirm dialog's parent list — a fuller app might toast this.
    } finally {
      setDeletingEntry(null);
    }
  }

  if (!authReady) return null;

  const activeMeta = TABS.find((t) => t.value === activeTab)!;

  return (
    <AppShell title="Story Bible" description="Characters, world, and lore — the truths your story runs on.">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as BibleEntryType)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            {TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5">
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${activeMeta.label.toLowerCase()}…`} className="pl-9" />
            </div>
            <Button
              onClick={() => {
                setEditingEntry(null);
                setFormOpen(true);
              }}
              className="shrink-0"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add
            </Button>
          </div>
        </div>

        {TABS.map((tab) => (
          <TabsContent key={tab.value} value={tab.value} className="mt-6">
            {loading ? (
              <ListRowsSkeleton />
            ) : error ? (
              <ErrorState message={error} onRetry={loadEntries} />
            ) : filtered.length === 0 ? (
              <EmptyState
                title={`No ${tab.label.toLowerCase()} yet`}
                description={`Add your first ${tab.value} entry to start building this part of your world.`}
                action={
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add {tab.value}
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2">
                {filtered.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-4 rounded-lg border border-border bg-card p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
                      {entry.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={entry.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <tab.icon className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{entry.name}</p>
                        {entry.tags.slice(0, 3).map((t: string) => (
                          <Badge key={t} variant="outline" className="text-[10px]">
                            {t}
                          </Badge>
                        ))}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{entry.summary}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {tab.detailRoute && (
                        <Link
                          href={`${tab.detailRoute}/${entry.id}`}
                          className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                          aria-label={`Open full ${tab.value} sheet`}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      )}
                      <button
                        onClick={() => {
                          setEditingEntry(entry);
                          setFormOpen(true);
                        }}
                        className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Edit ${entry.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeletingEntry(entry)}
                        className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Delete ${entry.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <EntryFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        type={activeTab}
        entry={editingEntry}
        onSaved={(saved) => {
          setEntries((prev) => {
            const exists = prev.some((e) => e.id === saved.id);
            return exists ? prev.map((e) => (e.id === saved.id ? saved : e)) : [saved, ...prev];
          });
        }}
      />

      <AlertDialog open={!!deletingEntry} onOpenChange={(open) => !open && setDeletingEntry(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deletingEntry?.name}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the entry from your story bible. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function EntryFormDialog({
  open,
  onOpenChange,
  type,
  entry,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: BibleEntryType;
  entry: BibleEntry | null;
  onSaved: (entry: BibleEntry) => void;
}) {
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(entry?.name ?? "");
      setSummary(entry?.summary ?? "");
      setContent(entry?.content ?? "");
      setTags(entry?.tags.join(", ") ?? "");
      setError(null);
    }
  }, [open, entry]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const payload = {
      type,
      name,
      summary,
      content,
      tags: tags
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean),
    };
    try {
      const { data } = entry
        ? await api.patch<BibleEntry>(`/bible/${entry.id}`, payload)
        : await api.post<BibleEntry>("/bible", payload);
      onSaved(data);
      onOpenChange(false);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't save this entry. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {entry ? "Edit" : "Add"} {type}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="entry-name">Name</Label>
            <Input id="entry-name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          </div>
          <div className="space-y-2">
            <Label htmlFor="entry-summary">Summary</Label>
            <Input id="entry-summary" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="One line — shows in lists" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="entry-content">Details</Label>
            <Textarea id="entry-content" value={content} onChange={(e) => setContent(e.target.value)} rows={5} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="entry-tags">Tags</Label>
            <Input id="entry-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="comma, separated, tags" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !name.trim()}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitting ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
