"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft, Sparkles, Loader2, User, Save, LayoutGrid } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { ErrorState, FormSkeleton } from "@/components/shared/ui-bits";
import type { CharacterDetail, CharacterPortrait } from "@/lib/types";

const FIELDS: { key: keyof Pick<CharacterDetail, "appearance" | "personality" | "backstory" | "goals" | "relationships">; label: string; hint: string }[] = [
  { key: "appearance", label: "Appearance", hint: "What they look like — build, style, distinguishing features." },
  { key: "personality", label: "Personality", hint: "Temperament, quirks, how they come across to others." },
  { key: "backstory", label: "Backstory", hint: "Where they came from and what shaped them." },
  { key: "goals", label: "Goals & motivations", hint: "What they want, and what's stopping them." },
  { key: "relationships", label: "Relationships", hint: "Key people in their life and how those ties work." },
];

export default function CharacterStudioPage({ params }: { params: { id: string } }) {
  const authReady = useAuthGuard();
  const { id } = params;

  const [character, setCharacter] = useState<CharacterDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [generatingPortrait, setGeneratingPortrait] = useState(false);
  const [generatingSheet, setGeneratingSheet] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    void loadCharacter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, id]);

  async function loadCharacter() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<CharacterDetail>(`/characters/${id}`);
      setCharacter(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load this character."));
    } finally {
      setLoading(false);
    }
  }

  function updateField<K extends keyof CharacterDetail>(key: K, value: CharacterDetail[K]) {
    setCharacter((prev: CharacterDetail | null) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!character) return;
    setSaving(true);
    setSaveError(null);
    try {
      const { data } = await api.patch<CharacterDetail>(`/characters/${id}`, character);
      setCharacter(data);
    } catch (err) {
      setSaveError(getErrorMessage(err, "Couldn't save your changes."));
    } finally {
      setSaving(false);
    }
  }

  async function handleGeneratePortrait() {
    setGeneratingPortrait(true);
    try {
      const { data } = await api.post<CharacterPortrait>(`/characters/${id}/portrait`);
      setCharacter((prev: CharacterDetail | null) => (prev ? { ...prev, portraits: [data, ...prev.portraits] } : prev));
    } catch (err) {
      setSaveError(getErrorMessage(err, "Couldn't forge a portrait right now."));
    } finally {
      setGeneratingPortrait(false);
    }
  }

  async function handleGenerateExpressionSheet() {
    setGeneratingSheet(true);
    try {
      const { data } = await api.post<{ expressionSheetUrl: string }>(`/characters/${id}/expression-sheet`);
      setCharacter((prev: CharacterDetail | null) => (prev ? { ...prev, expressionSheetUrl: data.expressionSheetUrl } : prev));
    } catch (err) {
      setSaveError(getErrorMessage(err, "Couldn't generate an expression sheet right now."));
    } finally {
      setGeneratingSheet(false);
    }
  }

  if (!authReady) return null;

  return (
    <AppShell>
      <div className="mb-6">
        <Link href="/bible" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-3.5 w-3.5" />
          Back to Story Bible
        </Link>
      </div>

      {loading ? (
        <FormSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCharacter} />
      ) : character ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
          <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">{character.name || "Untitled character"}</h1>
                <p className="text-sm text-muted-foreground">Last updated {formatRelativeTime(character.updatedAt)}</p>
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>

            {saveError && (
              <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {saveError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="char-name">Name</Label>
                <Input id="char-name" value={character.name} onChange={(e) => updateField("name", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="char-age">Age</Label>
                <Input id="char-age" value={character.age ?? ""} onChange={(e) => updateField("age", e.target.value)} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="char-role">Role in the story</Label>
                <Input id="char-role" value={character.role} onChange={(e) => updateField("role", e.target.value)} placeholder="Protagonist, antagonist, mentor…" />
              </div>
              <div className="space-y-2 sm:col-span-3">
                <Label htmlFor="char-tags">Tags</Label>
                <Input
                  id="char-tags"
                  value={character.tags.join(", ")}
                  onChange={(e) =>
                    updateField(
                      "tags",
                      e.target.value.split(",").map((t) => t.trim()).filter(Boolean)
                    )
                  }
                  placeholder="comma, separated, tags"
                />
              </div>
            </div>

            {FIELDS.map((field) => (
              <div key={field.key} className="space-y-2 rounded-lg border border-border bg-card p-5">
                <Label htmlFor={field.key}>{field.label}</Label>
                <p className="text-xs text-muted-foreground">{field.hint}</p>
                <Textarea
                  id={field.key}
                  value={character[field.key] as string}
                  onChange={(e) => updateField(field.key, e.target.value as CharacterDetail[typeof field.key])}
                  rows={4}
                />
              </div>
            ))}
          </form>

          <div className="space-y-6">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-display)] font-semibold">Portraits</h2>
                <Button size="sm" variant="secondary" onClick={handleGeneratePortrait} disabled={generatingPortrait}>
                  {generatingPortrait ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                  {generatingPortrait ? "Forging…" : "Generate"}
                </Button>
              </div>
              {character.portraits.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border py-10 text-center">
                  <User className="h-6 w-6 text-muted-foreground/50" />
                  <p className="max-w-[180px] text-xs text-muted-foreground">No portraits yet — generate the first one.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {character.portraits.map((portrait: CharacterPortrait) => (
                    <button
                      key={portrait.id}
                      onClick={() => setLightboxUrl(portrait.url)}
                      className="aspect-square overflow-hidden rounded-md bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={portrait.url} alt={portrait.label} className="h-full w-full object-cover transition-transform hover:scale-105" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-display)] font-semibold">Expression sheet</h2>
                <Button size="sm" variant="secondary" onClick={handleGenerateExpressionSheet} disabled={generatingSheet}>
                  {generatingSheet ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <LayoutGrid className="mr-1.5 h-3.5 w-3.5" />}
                  {generatingSheet ? "Generating…" : "Generate"}
                </Button>
              </div>
              {character.expressionSheetUrl ? (
                <button
                  onClick={() => setLightboxUrl(character.expressionSheetUrl!)}
                  className="w-full overflow-hidden rounded-md bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={character.expressionSheetUrl} alt="Expression sheet" className="w-full object-cover" />
                </button>
              ) : (
                <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border py-10 text-center">
                  <LayoutGrid className="h-6 w-6 text-muted-foreground/50" />
                  <p className="max-w-[180px] text-xs text-muted-foreground">Generates a grid of expressions from your latest portrait.</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {character.tags.map((tag: string) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <Dialog open={!!lightboxUrl} onOpenChange={(open) => !open && setLightboxUrl(null)}>
        <DialogContent className="max-w-2xl border-none bg-transparent p-0 shadow-none">
          {lightboxUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={lightboxUrl} alt="" className="w-full rounded-lg" />
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
