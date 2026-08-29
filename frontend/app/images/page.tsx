"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Sparkles, Loader2, X, ImageOff } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { ErrorState, EmptyState } from "@/components/shared/ui-bits";
import type { ImageAsset, ImageType } from "@/lib/types";

const TYPE_OPTIONS: { value: ImageType | "all"; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "portrait", label: "Portraits" },
  { value: "environment", label: "Environments" },
  { value: "map", label: "Maps" },
  { value: "concept", label: "Concept art" },
  { value: "other", label: "Other" },
];

export default function ImageStudioPage() {
  const authReady = useAuthGuard();
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<ImageType | "all">("all");
  const [characterFilter, setCharacterFilter] = useState<string>("all");
  const [bookFilter, setBookFilter] = useState<string>("all");
  const [viewing, setViewing] = useState<ImageAsset | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    void loadImages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  async function loadImages() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<ImageAsset[]>("/images");
      setImages(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load your images right now."));
    } finally {
      setLoading(false);
    }
  }

  const characterOptions = useMemo(() => {
    const map = new Map<string, string>();
    images.forEach((img) => img.characterId && img.characterName && map.set(img.characterId, img.characterName));
    return Array.from(map.entries());
  }, [images]);

  const bookOptions = useMemo(() => {
    const map = new Map<string, string>();
    images.forEach((img) => img.bookId && img.bookTitle && map.set(img.bookId, img.bookTitle));
    return Array.from(map.entries());
  }, [images]);

  const filtered = useMemo(() => {
    return images.filter((img) => {
      if (typeFilter !== "all" && img.type !== typeFilter) return false;
      if (characterFilter !== "all" && img.characterId !== characterFilter) return false;
      if (bookFilter !== "all" && img.bookId !== bookFilter) return false;
      return true;
    });
  }, [images, typeFilter, characterFilter, bookFilter]);

  if (!authReady) return null;

  return (
    <AppShell title="Image Studio" description="Every portrait, environment, and concept piece in your realm.">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as ImageType | "all")}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {characterOptions.length > 0 && (
            <Select value={characterFilter} onValueChange={(value) => setCharacterFilter(value ?? "")}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All characters" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All characters</SelectItem>
                {characterOptions.map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {bookOptions.length > 0 && (
            <Select value={bookFilter} onValueChange={(value) => setBookFilter(value ?? "")}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All books" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All books</SelectItem>
                {bookOptions.map(([id, titleText]) => (
                  <SelectItem key={id} value={id}>
                    {titleText}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <Button onClick={() => setGenerateOpen(true)} className="shrink-0">
          <Sparkles className="mr-2 h-4 w-4" />
          Generate image
        </Button>
      </div>

      {loading ? (
        <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="animate-pulse break-inside-avoid rounded-lg bg-muted" style={{ height: 120 + (i % 3) * 60 }} />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadImages} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={images.length === 0 ? "No images yet" : "No matches"}
          description={images.length === 0 ? "Generate your first portrait, environment, or concept piece." : "Try a different filter."}
          action={
            images.length === 0 ? (
              <Button size="sm" onClick={() => setGenerateOpen(true)}>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate image
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-4">
          {filtered.map((img) => (
            <button
              key={img.id}
              onClick={() => setViewing(img)}
              className="group block w-full break-inside-avoid overflow-hidden rounded-lg border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.prompt ?? img.type} className="w-full object-cover transition-transform duration-200 group-hover:scale-105" />
            </button>
          ))}
        </div>
      )}

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-3xl">
          {viewing && (
            <div className="space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={viewing.url} alt={viewing.prompt ?? viewing.type} className="w-full rounded-lg" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                <span className="capitalize">{viewing.type}{viewing.characterName ? ` · ${viewing.characterName}` : ""}{viewing.bookTitle ? ` · ${viewing.bookTitle}` : ""}</span>
                <span>{formatRelativeTime(viewing.createdAt)}</span>
              </div>
              {viewing.prompt && <p className="text-sm text-foreground">{viewing.prompt}</p>}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <GeneratePanel
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onGenerated={(img) => setImages((prev) => [img, ...prev])}
      />
    </AppShell>
  );
}

function GeneratePanel({
  open,
  onOpenChange,
  onGenerated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated: (img: ImageAsset) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [type, setType] = useState<ImageType>("concept");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await api.post<ImageAsset>("/images/generate", { prompt, type });
      onGenerated(data);
      onOpenChange(false);
      setPrompt("");
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't generate that image right now."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 font-[family-name:var(--font-display)] text-lg font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />
            Generate image
          </h2>
          <button onClick={() => onOpenChange(false)} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <label htmlFor="gen-type" className="text-sm font-medium">
              Type
            </label>
            <Select value={type} onValueChange={(v) => setType(v as ImageType)}>
              <SelectTrigger id="gen-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.filter((o) => o.value !== "all").map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label htmlFor="gen-prompt" className="text-sm font-medium">
              Prompt
            </label>
            <Textarea
              id="gen-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A windswept coastal fortress at dusk, storm clouds gathering…"
              rows={4}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting || !prompt.trim()}>
            {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {submitting ? "Forging image…" : "Generate"}
          </Button>
          {!submitting && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ImageOff className="h-3.5 w-3.5" />
              Generation runs on your configured image model — set it in Settings.
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
