"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Save, Download, User } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { ErrorState, FormSkeleton } from "@/components/shared/ui-bits";
import type { AccountSettings, AiSettings } from "@/lib/types";

const STORY_MODELS = [
  { value: "balanced", label: "Balanced — steady prose, fewer surprises" },
  { value: "creative", label: "Creative — more unexpected turns of phrase" },
  { value: "precise", label: "Precise — sticks closely to your instructions" },
];

const IMAGE_MODELS = [
  { value: "standard", label: "Standard — fast, general-purpose art" },
  { value: "painterly", label: "Painterly — illustrative, textured" },
  { value: "photoreal", label: "Photoreal — high-detail realism" },
];

export default function SettingsPage() {
  const authReady = useAuthGuard();
  const [account, setAccount] = useState<AccountSettings | null>(null);
  const [ai, setAi] = useState<AiSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [savingAccount, setSavingAccount] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [savingAi, setSavingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    void loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  async function loadSettings() {
    setLoading(true);
    setError(null);
    try {
      const [accountRes, aiRes] = await Promise.all([
        api.get<AccountSettings>("/settings/account"),
        api.get<AiSettings>("/settings/ai"),
      ]);
      setAccount(accountRes.data);
      setAi(aiRes.data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load your settings right now."));
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveAccount(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    setSavingAccount(true);
    setAccountError(null);
    try {
      const { data } = await api.patch<AccountSettings>("/settings/account", account);
      setAccount(data);
    } catch (err) {
      setAccountError(getErrorMessage(err, "Couldn't save your account details."));
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleSaveAi() {
    if (!ai) return;
    setSavingAi(true);
    setAiError(null);
    try {
      const { data } = await api.patch<AiSettings>("/settings/ai", ai);
      setAi(data);
    } catch (err) {
      setAiError(getErrorMessage(err, "Couldn't save your AI settings."));
    } finally {
      setSavingAi(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    try {
      const response = await api.get("/settings/export-data", { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = "realm-forge-export.zip";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(getErrorMessage(err, "Couldn't export your data right now."));
    } finally {
      setExporting(false);
    }
  }

  if (!authReady) return null;

  return (
    <AppShell title="Settings" description="Your account and how the AI behaves across Realm Forge.">
      {loading ? (
        <FormSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadSettings} />
      ) : (
        <div className="max-w-2xl space-y-8">
          {/* Account */}
          {account && (
            <section className="space-y-4 rounded-lg border border-border bg-card p-5">
              <h2 className="flex items-center gap-1.5 font-[family-name:var(--font-display)] text-lg font-semibold">
                <User className="h-4 w-4" />
                Account
              </h2>
              <form onSubmit={handleSaveAccount} className="space-y-4">
                {accountError && (
                  <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {accountError}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="settings-name">Display name</Label>
                  <Input
                    id="settings-name"
                    value={account.displayName}
                    onChange={(e) => setAccount({ ...account, displayName: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="settings-email">Email</Label>
                  <Input
                    id="settings-email"
                    type="email"
                    value={account.email}
                    onChange={(e) => setAccount({ ...account, email: e.target.value })}
                  />
                </div>
                <Button type="submit" size="sm" disabled={savingAccount}>
                  {savingAccount ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-2 h-3.5 w-3.5" />}
                  {savingAccount ? "Saving…" : "Save account"}
                </Button>
              </form>
            </section>
          )}

          {/* AI models */}
          {ai && (
            <section className="space-y-5 rounded-lg border border-border bg-card p-5">
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold">AI behavior</h2>
              {aiError && (
                <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {aiError}
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="story-model">Story generation model</Label>
                <Select value={ai.storyModel} onValueChange={(v) => setAi({ ...ai, storyModel: v })}>
                  <SelectTrigger id="story-model">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STORY_MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="image-model">Image generation model</Label>
                <Select value={ai.imageModel} onValueChange={(v) => setAi({ ...ai, imageModel: v })}>
                  <SelectTrigger id="image-model">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {IMAGE_MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="temperature">Temperature</Label>
                  <span className="font-[family-name:var(--font-mono)] text-xs text-muted-foreground">{ai.temperature.toFixed(1)}</span>
                </div>
                <Slider
                  id="temperature"
                  min={0}
                  max={1}
                  step={0.1}
                  value={[ai.temperature]}
                  onValueChange={(value) => { const v = Array.isArray(value) ? value[0] : value; setAi({ ...ai, temperature: v }) }}
                />
                <p className="text-xs text-muted-foreground">Lower keeps the AI predictable and on-voice. Higher gives it more creative range.</p>
              </div>
              <Button size="sm" onClick={handleSaveAi} disabled={savingAi}>
                {savingAi ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-2 h-3.5 w-3.5" />}
                {savingAi ? "Saving…" : "Save AI settings"}
              </Button>
            </section>
          )}

          {/* Data export */}
          <section className="space-y-3 rounded-lg border border-border bg-card p-5">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold">Your data</h2>
            <p className="text-sm text-muted-foreground">Download everything in your account — projects, story bible, images, and chat history.</p>
            {exportError && <p className="text-sm text-destructive">{exportError}</p>}
            <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
              {exporting ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}
              {exporting ? "Preparing export…" : "Export my data"}
            </Button>
          </section>
        </div>
      )}
    </AppShell>
  );
}
