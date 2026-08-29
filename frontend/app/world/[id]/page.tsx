"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft, Sparkles, Loader2, Save, Map as MapIcon, Mountain } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { ErrorState, FormSkeleton } from "@/components/shared/ui-bits";
import type { LocationDetail } from "@/lib/types";

const FIELDS: { key: keyof Pick<LocationDetail, "description" | "history" | "climate" | "notableFeatures">; label: string; hint: string }[] = [
  { key: "description", label: "Description", hint: "What it looks and feels like on arrival." },
  { key: "history", label: "History", hint: "How it came to be, and what's happened here." },
  { key: "climate", label: "Climate & geography", hint: "Weather, terrain, natural resources." },
  { key: "notableFeatures", label: "Notable features", hint: "Landmarks, factions, or dangers worth knowing." },
];

export default function WorldBuilderPage({ params }: { params: { id: string } }) {
  const authReady = useAuthGuard();
  const { id } = params;

  const [location, setLocation] = useState<LocationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [generatingArt, setGeneratingArt] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    void loadLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, id]);

  async function loadLocation() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<LocationDetail>(`/world/${id}`);
      setLocation(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load this location."));
    } finally {
      setLoading(false);
    }
  }

  function updateField<K extends keyof LocationDetail>(key: K, value: LocationDetail[K]) {
    setLocation((prev: LocationDetail | null) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!location) return;
    setSaving(true);
    setSaveError(null);
    try {
      const { data } = await api.patch<LocationDetail>(`/world/${id}`, location);
      setLocation(data);
    } catch (err) {
      setSaveError(getErrorMessage(err, "Couldn't save your changes."));
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateArt() {
    setGeneratingArt(true);
    try {
      const { data } = await api.post<{ environmentArtUrl: string }>(`/world/${id}/environment-art`);
      setLocation((prev: LocationDetail | null) => (prev ? { ...prev, environmentArtUrl: data.environmentArtUrl } : prev));
    } catch (err) {
      setSaveError(getErrorMessage(err, "Couldn't generate environment art right now."));
    } finally {
      setGeneratingArt(false);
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
        <ErrorState message={error} onRetry={loadLocation} />
      ) : location ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
          <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">{location.name || "Untitled location"}</h1>
                <p className="text-sm text-muted-foreground">Last updated {formatRelativeTime(location.updatedAt)}</p>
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

            <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="loc-name">Name</Label>
                <Input id="loc-name" value={location.name} onChange={(e) => updateField("name", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="loc-type">Type</Label>
                <Input id="loc-type" value={location.type} onChange={(e) => updateField("type", e.target.value)} placeholder="City, region, realm, ruin…" />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="loc-region">Region</Label>
                <Input id="loc-region" value={location.region} onChange={(e) => updateField("region", e.target.value)} placeholder="Where this sits in the wider world" />
              </div>
            </div>

            {FIELDS.map((field) => (
              <div key={field.key} className="space-y-2 rounded-lg border border-border bg-card p-5">
                <Label htmlFor={field.key}>{field.label}</Label>
                <p className="text-xs text-muted-foreground">{field.hint}</p>
                <Textarea
                  id={field.key}
                  value={location[field.key] as string}
                  onChange={(e) => updateField(field.key, e.target.value as LocationDetail[typeof field.key])}
                  rows={4}
                />
              </div>
            ))}
          </form>

          <div className="space-y-6">
            <div className="rounded-lg border border-border bg-card p-4">
              <h2 className="mb-3 flex items-center gap-1.5 font-[family-name:var(--font-display)] font-semibold">
                <MapIcon className="h-4 w-4" />
                Map thumbnail
              </h2>
              {location.mapThumbnailUrl ? (
                <Link href="/maps" className="block overflow-hidden rounded-md bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={location.mapThumbnailUrl} alt="" className="w-full object-cover transition-transform hover:scale-105" />
                </Link>
              ) : (
                <Link
                  href="/maps"
                  className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border py-10 text-center transition-colors hover:border-primary/40"
                >
                  <MapIcon className="h-6 w-6 text-muted-foreground/50" />
                  <p className="max-w-[180px] text-xs text-muted-foreground">No map yet — open Map Studio to draw one.</p>
                </Link>
              )}
            </div>

            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-display)] font-semibold">Environment art</h2>
                <Button size="sm" variant="secondary" onClick={handleGenerateArt} disabled={generatingArt}>
                  {generatingArt ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                  {generatingArt ? "Forging…" : "Generate"}
                </Button>
              </div>
              {location.environmentArtUrl ? (
                <div className="overflow-hidden rounded-md bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={location.environmentArtUrl} alt="" className="w-full object-cover" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border py-10 text-center">
                  <Mountain className="h-6 w-6 text-muted-foreground/50" />
                  <p className="max-w-[180px] text-xs text-muted-foreground">Generate concept art based on the description above.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
