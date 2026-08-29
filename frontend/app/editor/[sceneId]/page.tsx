"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  ChevronLeft,
  Menu,
  Sparkles,
  Bold as BoldIcon,
  Italic as ItalicIcon,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { fontVariables } from "@/lib/fonts";
import { formatNumber } from "@/lib/format";
import { ErrorState } from "@/components/shared/ui-bits";
import { cn } from "@/lib/utils";
import type { Scene, SceneNode } from "@/lib/types";

type SaveState = "saved" | "saving" | "dirty" | "error";

const AI_PRESETS = [
  { label: "Continue this scene", prompt: "Continue the scene naturally from where it leaves off." },
  { label: "Tighten pacing", prompt: "Rewrite the selected passage to tighten pacing without losing voice." },
  { label: "Add sensory detail", prompt: "Add grounded sensory detail to the current passage." },
];

export default function StoryEditorPage({ params }: { params: { sceneId: string } }) {
  const authReady = useAuthGuard();
  const router = useRouter();
  const { sceneId } = params;

  const [scene, setScene] = useState<Scene | null>(null);
  const [sceneTree, setSceneTree] = useState<SceneNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [wordCount, setWordCount] = useState(0);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const dirtyRef = useRef(false);

  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder: "Begin writing…" })],
    content: "",
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      dirtyRef.current = true;
      setSaveState("dirty");
      const text = editor.getText();
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
    },
    editorProps: {
      attributes: {
        class:
          "prose prose-invert max-w-none focus:outline-none min-h-[60vh] font-[family-name:var(--font-display)] text-[1.05rem] leading-relaxed",
      },
    },
  });

  const loadScene = useCallback(async () => {
    if (!editor) return;
    setLoading(true);
    setError(null);
    try {
      const [sceneRes, treeRes] = await Promise.all([
        api.get<Scene>(`/scenes/${sceneId}`),
        api.get<SceneNode[]>(`/scenes/${sceneId}/tree`),
      ]);
      setScene(sceneRes.data);
      setSceneTree(treeRes.data);
      editor.commands.setContent(sceneRes.data.content || "");
      const text = editor.getText();
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      dirtyRef.current = false;
      setSaveState("saved");
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load this scene."));
    } finally {
      setLoading(false);
    }
  }, [sceneId, editor]);

  useEffect(() => {
    if (!authReady || !editor) return;
    void loadScene();
  }, [authReady, editor, loadScene]);

  const saveScene = useCallback(async () => {
    if (!editor || !dirtyRef.current) return;
    setSaveState("saving");
    try {
      const html = editor.getHTML();
      await api.patch(`/scenes/${sceneId}`, { content: html });
      dirtyRef.current = false;
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [editor, sceneId]);

  // Autosave every 30 seconds while there are unsaved changes.
  useEffect(() => {
    const interval = setInterval(() => {
      void saveScene();
    }, 30000);
    return () => clearInterval(interval);
  }, [saveScene]);

  // Best-effort save when navigating away from the editor.
  useEffect(() => {
    return () => {
      void saveScene();
    };
  }, [saveScene]);

  async function requestAiSuggestion(prompt: string) {
    if (!editor) return;
    setAiLoading(true);
    setAiError(null);
    setAiSuggestion(null);
    try {
      const { from, to } = editor.state.selection;
      const selection = editor.state.doc.textBetween(from, to, " ");
      const { data } = await api.post<{ suggestion: string }>("/ai/story-assist", {
        sceneId,
        instruction: prompt,
        selection,
        context: editor.getText().slice(-4000),
      });
      setAiSuggestion(data.suggestion);
    } catch (err) {
      setAiError(getErrorMessage(err, "The AI couldn't generate a suggestion just now."));
    } finally {
      setAiLoading(false);
    }
  }

  function insertSuggestion() {
    if (!editor || !aiSuggestion) return;
    editor.chain().focus().insertContent(`<p>${aiSuggestion}</p>`).run();
    setAiSuggestion(null);
    setAiPrompt("");
  }

  if (!authReady) return null;

  return (
    <div className={cn(fontVariables, "font-[family-name:var(--font-sans)] flex h-screen flex-col bg-background text-foreground")}>
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/projects"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Back to projects"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <button
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
            onClick={() => setLeftOpen(true)}
            aria-label="Open scene tree"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="truncate text-sm font-medium">{scene?.title ?? "Untitled scene"}</span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden font-[family-name:var(--font-mono)] text-xs text-muted-foreground sm:inline">
            {formatNumber(wordCount)} words
          </span>
          <SaveIndicator state={saveState} onRetry={saveScene} />
          <button
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground xl:hidden"
            onClick={() => setRightOpen(true)}
            aria-label="Open AI controls"
          >
            <Sparkles className="h-4 w-4" />
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <ErrorState message={error} onRetry={loadScene} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-border p-3 lg:block">
            <SceneTree nodes={sceneTree} activeId={sceneId} onSelect={(id) => router.push(`/editor/${id}`)} />
          </aside>
          {leftOpen && (
            <MobilePanel title="Scenes" onClose={() => setLeftOpen(false)}>
              <SceneTree
                nodes={sceneTree}
                activeId={sceneId}
                onSelect={(id) => {
                  router.push(`/editor/${id}`);
                  setLeftOpen(false);
                }}
              />
            </MobilePanel>
          )}

          <main className="min-w-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl px-6 py-8 sm:px-10">
              {editor && (
                <div className="mb-4 flex flex-wrap items-center gap-1 border-b border-border pb-3">
                  <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive("bold")} label="Bold">
                    <BoldIcon className="h-4 w-4" />
                  </ToolbarButton>
                  <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive("italic")} label="Italic">
                    <ItalicIcon className="h-4 w-4" />
                  </ToolbarButton>
                  <ToolbarButton
                    onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                    active={editor.isActive("heading", { level: 2 })}
                    label="Heading"
                  >
                    <Heading2 className="h-4 w-4" />
                  </ToolbarButton>
                  <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive("bulletList")} label="Bullet list">
                    <List className="h-4 w-4" />
                  </ToolbarButton>
                  <ToolbarButton
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    active={editor.isActive("orderedList")}
                    label="Numbered list"
                  >
                    <ListOrdered className="h-4 w-4" />
                  </ToolbarButton>
                  <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive("blockquote")} label="Quote">
                    <Quote className="h-4 w-4" />
                  </ToolbarButton>
                  <div className="mx-1 h-4 w-px bg-border" />
                  <ToolbarButton onClick={() => editor.chain().focus().undo().run()} label="Undo">
                    <Undo2 className="h-4 w-4" />
                  </ToolbarButton>
                  <ToolbarButton onClick={() => editor.chain().focus().redo().run()} label="Redo">
                    <Redo2 className="h-4 w-4" />
                  </ToolbarButton>
                </div>
              )}
              <EditorContent editor={editor} />
            </div>
          </main>

          <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-border p-4 xl:block">
            <AiControls
              prompt={aiPrompt}
              setPrompt={setAiPrompt}
              loading={aiLoading}
              error={aiError}
              suggestion={aiSuggestion}
              onGenerate={requestAiSuggestion}
              onInsert={insertSuggestion}
              onDiscard={() => setAiSuggestion(null)}
            />
          </aside>
          {rightOpen && (
            <MobilePanel title="AI controls" onClose={() => setRightOpen(false)}>
              <AiControls
                prompt={aiPrompt}
                setPrompt={setAiPrompt}
                loading={aiLoading}
                error={aiError}
                suggestion={aiSuggestion}
                onGenerate={requestAiSuggestion}
                onInsert={insertSuggestion}
                onDiscard={() => setAiSuggestion(null)}
              />
            </MobilePanel>
          )}
        </div>
      )}
    </div>
  );
}

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const config: Record<SaveState, { label: string; className: string }> = {
    saved: { label: "Saved", className: "text-muted-foreground" },
    saving: { label: "Saving…", className: "text-muted-foreground" },
    dirty: { label: "Unsaved changes", className: "text-accent" },
    error: { label: "Save failed — retry", className: "cursor-pointer text-destructive underline" },
  };
  const c = config[state];
  return (
    <span
      className={cn("font-[family-name:var(--font-mono)] text-xs", c.className)}
      onClick={state === "error" ? onRetry : undefined}
      role={state === "error" ? "button" : undefined}
    >
      {c.label}
    </span>
  );
}

function ToolbarButton({
  onClick,
  active,
  label,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active && "bg-primary/10 text-primary"
      )}
    >
      {children}
    </button>
  );
}

function SceneTree({
  nodes,
  activeId,
  onSelect,
  depth = 0,
}: {
  nodes: SceneNode[];
  activeId: string;
  onSelect: (id: string) => void;
  depth?: number;
}) {
  if (nodes.length === 0 && depth === 0) {
    return <p className="px-2 py-4 text-sm text-muted-foreground">No scenes yet.</p>;
  }
  return (
    <ul className="space-y-0.5">
      {nodes.map((node) => (
        <li key={node.id}>
          <button
            onClick={() => onSelect(node.id)}
            style={{ paddingLeft: `${depth * 14 + 10}px` }}
            className={cn(
              "flex w-full items-center justify-between rounded-md py-2 pr-2 text-left text-sm transition-colors hover:bg-muted",
              node.id === activeId ? "bg-primary/10 font-medium text-foreground" : "text-muted-foreground"
            )}
          >
            <span className="truncate">{node.title}</span>
            <span className="ml-2 shrink-0 font-[family-name:var(--font-mono)] text-[10px] text-muted-foreground">
              {formatNumber(node.wordCount)}
            </span>
          </button>
          {node.children && node.children.length > 0 && (
            <SceneTree nodes={node.children} activeId={activeId} onSelect={onSelect} depth={depth + 1} />
          )}
        </li>
      ))}
    </ul>
  );
}

function MobilePanel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex">
      <button aria-label="Close panel" onClick={onClose} className="flex-1 bg-background/80 backdrop-blur-sm" />
      <div className="h-full w-80 max-w-[85vw] overflow-y-auto border-l border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AiControls({
  prompt,
  setPrompt,
  loading,
  error,
  suggestion,
  onGenerate,
  onInsert,
  onDiscard,
}: {
  prompt: string;
  setPrompt: (v: string) => void;
  loading: boolean;
  error: string | null;
  suggestion: string | null;
  onGenerate: (prompt: string) => void;
  onInsert: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-1.5 font-[family-name:var(--font-display)] font-semibold">
          <Sparkles className="h-4 w-4 text-secondary" />
          AI co-writer
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">Select text first to focus a rewrite, or leave nothing selected to continue the scene.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        {AI_PRESETS.map((preset) => (
          <button
            key={preset.label}
            onClick={() => onGenerate(preset.prompt)}
            disabled={loading}
            className="rounded-md border border-border px-3 py-2 text-left text-sm transition-colors hover:border-primary/40 hover:bg-muted disabled:opacity-50"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Or describe what you want, e.g. 'Give this character a nervous tic in dialogue.'"
          rows={3}
        />
        <Button size="sm" className="w-full" disabled={loading || !prompt.trim()} onClick={() => onGenerate(prompt)}>
          {loading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-2 h-3.5 w-3.5" />}
          {loading ? "Thinking…" : "Generate"}
        </Button>
      </div>

      {error && <ErrorState message={error} />}

      {suggestion && (
        <div className="space-y-2 rounded-md border border-secondary/30 bg-secondary/5 p-3">
          <p className="text-sm leading-relaxed">{suggestion}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={onInsert}>
              Insert
            </Button>
            <Button size="sm" variant="ghost" onClick={onDiscard}>
              Discard
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
