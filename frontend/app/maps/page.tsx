"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type Konva from "konva";
import { Download, Loader2, Save, Tag, Paintbrush } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { fontVariables } from "@/lib/fonts";
import { ErrorState } from "@/components/shared/ui-bits";
import { cn } from "@/lib/utils";
import type { MapDoc, MapLabel, MapLayer, MapStroke } from "@/lib/types";

// react-konva touches the canvas API at import time, so it must never run during SSR.
const MapCanvas = dynamic(
  () => import("@/components/maps/map-canvas"),
  {
    ssr: false,
  }
);

// Konva draws to a raw <canvas>, so shape colors must be literal values — CSS custom
// properties like hsl(var(--x)) can't be resolved by the canvas 2D context.

const TERRAIN_BRUSHES = [
  { name: "Forest", color: "#3f6b45" },
  { name: "Mountains", color: "#7a746a" },
  { name: "Water", color: "#3f6fa0" },
  { name: "Desert", color: "#c7a06a" },
  { name: "Plains", color: "#7f9a56" },
  { name: "Snow", color: "#e7e3d8" },
];

const BRUSH_SIZES = [
  { label: "S", value: 4 },
  { label: "M", value: 10 },
  { label: "L", value: 18 },
];
function makeId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return makeId();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

function buildGridLines(width: number, height: number, cell = 40): number[][] {
  const lines: number[][] = [];
  for (let x = 0; x <= width; x += cell) lines.push([x, 0, x, height]);
  for (let y = 0; y <= height; y += cell) lines.push([0, y, width, y]);
  return lines;
}

const DEFAULT_LAYERS: MapLayer[] = [
  { id: "terrain", name: "Terrain", visible: true, kind: "terrain" },
  { id: "labels", name: "Labels", visible: true, kind: "labels" },
  { id: "grid", name: "Grid", visible: true, kind: "grid" },
];

type LabelDialogState = { mode: "add"; x: number; y: number } | { mode: "edit"; label: MapLabel } | null;

export default function MapStudioPage() {
  const authReady = useAuthGuard();
  const stageRef = useRef<Konva.Stage | null>(null);
  const isDrawingRef = useRef(false);

  const [mapDoc, setMapDoc] = useState<MapDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [strokes, setStrokes] = useState<MapStroke[]>([]);
  const [labels, setLabels] = useState<MapLabel[]>([]);
  const [layers, setLayers] = useState<MapLayer[]>(DEFAULT_LAYERS);
  const [size, setSize] = useState({ width: 1200, height: 800 });

  const [tool, setTool] = useState<"brush" | "label">("brush");
  const [brushColor, setBrushColor] = useState(TERRAIN_BRUSHES[0].color);
  const [brushWidth, setBrushWidth] = useState(BRUSH_SIZES[1].value);
  const [labelDialog, setLabelDialog] = useState<LabelDialogState>(null);
  const [labelDraft, setLabelDraft] = useState("");

const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    void loadMap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  async function loadMap() {
  setLoading(true);
  setError(null);

  try {
    let { data } = await api.get<MapDoc>("/maps/current");

    if (!data.backgroundImageUrl) {
      setGenerating(true);

      const generated = await api.post<MapDoc>(
  "/maps/current/generate",
  {},
  {
    timeout: 900000,
  }
);

      data = generated.data;
    }

    setMapDoc(data);
    setStrokes(data.strokes ?? []);
    setLabels(data.labels ?? []);
    setLayers(
      data.layers?.length
        ? data.layers
        : DEFAULT_LAYERS
    );
    setSize({
      width: data.width || 1200,
      height: data.height || 800,
    });
  } catch (err) {
    setError(
      getErrorMessage(
        err,
        "Couldn't load or generate your world map."
      )
    );
  } finally {
    setGenerating(false);
    setLoading(false);
  }
}

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    try {
      await api.patch(`/maps/current`, { strokes, labels, layers, width: size.width, height: size.height });
    } catch (err) {
      setSaveError(getErrorMessage(err, "Couldn't save your map."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerate() {
  if (regenerating) return;

  setRegenerating(true);
  setSaveError(null);

  try {
    const { data } = await api.post<MapDoc>(
  "/maps/current/generate",
  {
    prompt: mapDoc?.backgroundPrompt ?? undefined,
  },
  {
    timeout: 900000,
  }
);

    setMapDoc(data);
    setLayers(
      data.layers?.length
        ? data.layers
        : DEFAULT_LAYERS
    );
  } catch (err) {
    setSaveError(
      getErrorMessage(
        err,
        "Couldn't regenerate the world map."
      )
    );
  } finally {
    setRegenerating(false);
  }
}

  function handleExport() {
    const stage = stageRef.current;
    if (!stage) return;
    const uri = stage.toDataURL({ pixelRatio: 2, mimeType: "image/png" });
    const link = document.createElement("a");
    link.download = `${(mapDoc?.name || "map").replace(/\s+/g, "-").toLowerCase()}.png`;
    link.href = uri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

function handleStrokeStart(x: number, y: number) {
  isDrawingRef.current = true;

  setStrokes((prev) => [
    ...prev,
    {
      id: makeId(),
      points: [x, y, x + 0.1, y + 0.1],
      color: brushColor,
      width: brushWidth,
      layerId: "terrain",
    },
  ]);
}

function handleStrokeMove(x: number, y: number) {
  if (!isDrawingRef.current) return;

  setStrokes((prev) => {
    if (prev.length === 0) return prev;

    const next = prev.slice();
    const last = next[next.length - 1];

    next[next.length - 1] = {
      ...last,
      points: [x, y, x + 0.1, y + 0.1]
    };

    return next;
  });
}

function handleStrokeEnd() {
  isDrawingRef.current = false;
}

function handleAddLabel(x: number, y: number) {
  setLabelDraft("");

  setLabelDialog({
    mode: "add",
    x,
    y,
  });
}

function handleEditLabel(label: MapLabel) {
  setLabelDraft(label.text);

  setLabelDialog({
    mode: "edit",
    label,
  });
}

function handleMoveLabel(
  id: string,
  x: number,
  y: number
) {
  setLabels((prev) =>
    prev.map((label) =>
      label.id === id
        ? {
            ...label,
            x,
            y,
          }
        : label
    )
  );
}

 

  // eslint-disable-next-line @typescript-eslint/no-explicit-any

  function toggleLayer(id: string) {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)));
  }

  function commitLabelDialog() {
    if (!labelDialog) return;
    const text = labelDraft.trim();
    if (!text) {
      setLabelDialog(null);
      return;
    }
    if (labelDialog.mode === "add") {
      setLabels((prev) => [...prev, { id: makeId(), text, x: labelDialog.x, y: labelDialog.y, layerId: "labels" }]);
    } else {
      setLabels((prev) => prev.map((l) => (l.id === labelDialog.label.id ? { ...l, text } : l)));
    }
    setLabelDialog(null);
  }

  const terrainVisible = layers.find((l) => l.kind === "terrain")?.visible ?? true;
  const labelsVisible = layers.find((l) => l.kind === "labels")?.visible ?? true;
  const gridVisible = layers.find((l) => l.kind === "grid")?.visible ?? true;
  const gridLines = useMemo(() => buildGridLines(size.width, size.height), [size.width, size.height]);

  if (!authReady) return null;

  return (
    <div className={cn(fontVariables, "font-[family-name:var(--font-sans)] flex h-screen flex-col bg-background text-foreground")}>
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h1 className="font-[family-name:var(--font-display)] text-lg font-semibold">{mapDoc?.name ?? "Map Studio"}</h1>
        <div className="flex items-center gap-2">
          {saveError && <span className="text-xs text-destructive">{saveError}</span>}
          <Button
  size="sm"
  variant="outline"
  onClick={handleSave}
  disabled={saving}
>
  {saving ? (
    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
  ) : (
    <Save className="mr-1.5 h-3.5 w-3.5" />
  )}
  Save
</Button>

<Button
  size="sm"
  variant="outline"
  onClick={handleRegenerate}
  disabled={regenerating}
>
  {regenerating ? (
    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
  ) : null}
  Regenerate AI Map
</Button>
          <Button size="sm" onClick={handleExport}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export PNG
          </Button>
        </div>
      </header>

      {loading ? (
  <div className="flex flex-1 flex-col items-center justify-center gap-4">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />

    <div className="text-center">
      <p className="font-medium">
        {generating
          ? "Generating your world map with AI…"
          : "Loading your world map…"}
      </p>

      {generating && (
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Realm Forge is creating the first map for this universe.
          CPU generation can take several minutes.
        </p>
      )}
    </div>
  </div>
      ) : error ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <ErrorState message={error} onRetry={loadMap} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          {/* Tools */}
          <aside className="hidden w-56 shrink-0 space-y-6 overflow-y-auto border-r border-border p-4 md:block">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Tool</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setTool("brush")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-xs font-medium",
                    tool === "brush" ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Paintbrush className="h-3.5 w-3.5" />
                  Terrain
                </button>
                <button
                  onClick={() => setTool("label")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-xs font-medium",
                    tool === "label" ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Tag className="h-3.5 w-3.5" />
                  Label
                </button>
              </div>
            </div>

            {tool === "brush" && (
              <>
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Terrain brush</p>
                  <div className="grid grid-cols-3 gap-2">
                    {TERRAIN_BRUSHES.map((brush) => (
                      <button
                        key={brush.name}
                        onClick={() => setBrushColor(brush.color)}
                        title={brush.name}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-md border p-1.5 text-center",
                          brushColor === brush.color ? "border-primary" : "border-border hover:border-muted-foreground"
                        )}
                      >
                        <span className="h-6 w-6 rounded-full" style={{ backgroundColor: brush.color }} />
                        <span className="text-[10px] text-muted-foreground">{brush.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Brush size</p>
                  <div className="flex gap-2">
                    {BRUSH_SIZES.map((s) => (
                      <button
                        key={s.label}
                        onClick={() => setBrushWidth(s.value)}
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-md border text-xs font-medium",
                          brushWidth === s.value ? "border-primary bg-primary/10" : "border-border text-muted-foreground hover:bg-muted"
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tool === "label" && <p className="text-xs text-muted-foreground">Click anywhere on the map to drop a label. Drag existing labels to reposition them, or click one to rename it.</p>}

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Layers</p>
              <div className="space-y-2">
                {layers.map((layer) => (
                  <label key={layer.id} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={layer.visible} onCheckedChange={() => toggleLayer(layer.id)} />
                    {layer.name}
                  </label>
                ))}
              </div>
            </div>
          </aside>

          {/* Canvas */}
          <main className="min-w-0 flex-1 overflow-auto bg-muted/30 p-4">
            <div className="inline-block rounded-lg border border-border shadow-sm">
            <MapCanvas
  ref={stageRef}
  width={size.width}
  height={size.height}
  backgroundImageUrl={mapDoc?.backgroundImageUrl ?? null}
  backgroundVisible={
  layers.find((layer) => layer.kind === "background")?.visible ?? true
}
  strokes={strokes}
  labels={labels}
  tool={tool}
  brushColor={brushColor}
  brushWidth={brushWidth}
  terrainVisible={terrainVisible}
  labelsVisible={labelsVisible}
  gridVisible={gridVisible}
  gridLines={gridLines}
  onStrokeStart={handleStrokeStart}
  onStrokeMove={handleStrokeMove}
  onStrokeEnd={handleStrokeEnd}
  onAddLabel={handleAddLabel}
  onEditLabel={handleEditLabel}
  onMoveLabel={handleMoveLabel}
/>        
            </div>
          </main>
        </div>
      )}

      <Dialog open={!!labelDialog} onOpenChange={(open) => !open && setLabelDialog(null)}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>{labelDialog?.mode === "edit" ? "Edit label" : "New label"}</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            value={labelDraft}
            onChange={(e) => setLabelDraft(e.target.value)}
            placeholder="Ravenhollow Pass"
            onKeyDown={(e) => e.key === "Enter" && commitLabelDialog()}
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setLabelDialog(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={commitLabelDialog} disabled={!labelDraft.trim()}>
              {labelDialog?.mode === "edit" ? "Save" : "Add label"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
