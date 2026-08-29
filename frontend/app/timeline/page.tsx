"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ComposedChart, XAxis, YAxis, CartesianGrid, Tooltip, Brush, ResponsiveContainer, Scatter } from "recharts";
import { Plus, Loader2, ScrollText } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { ErrorState, EmptyState } from "@/components/shared/ui-bits";
import { cn } from "@/lib/utils";
import type { BibleEntry, TimelineEvent } from "@/lib/types";

type LanedEvent = TimelineEvent & { lane: number };

function assignLanes(events: TimelineEvent[]): LanedEvent[] {
  const sorted = [...events].sort((a, b) => a.dateValue - b.dateValue);
  if (sorted.length === 0) return [];
  const range = sorted[sorted.length - 1].dateValue - sorted[0].dateValue || 1;
  const minGap = range / 30;
  const laneEnds: number[] = [];
  return sorted.map((event) => {
    let lane = laneEnds.findIndex((end) => event.dateValue - end > minGap);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(event.dateValue);
    } else {
      laneEnds[lane] = event.dateValue;
    }
    return { ...event, lane };
  });
}

function formatDateTick(value: number): string {
  const year = new Date(value).getFullYear();
  if (!Number.isNaN(year) && year > 1000 && year < 3000) return String(year);
  return String(Math.round(value));
}

function EventTooltip({ active, payload }: { active?: boolean; payload?: { payload: LanedEvent }[] }) {
  if (!active || !payload?.length) return null;
  const event = payload[0].payload;
  return (
    <div className="max-w-[220px] rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="font-medium">{event.title}</p>
      <p className="text-muted-foreground">{event.date}</p>
    </div>
  );
}

function renderNode(onNodeClick: (event: LanedEvent) => void) {
  // eslint-disable-next-line react/display-name
  return (props: { cx?: number; cy?: number; payload?: LanedEvent }) => {
    const { cx, cy, payload } = props;
    if (cx == null || cy == null || !payload) return <g />;
    const linked = !!payload.linkedEntryId;
    const color = linked ? "hsl(var(--secondary))" : "hsl(var(--primary))";
    return (
      <g style={{ cursor: "pointer" }} onClick={() => onNodeClick(payload)}>
        <circle cx={cx} cy={cy} r={10} fill={color} fillOpacity={0.2} />
        <circle cx={cx} cy={cy} r={5} fill={color} stroke="hsl(var(--background))" strokeWidth={2} />
      </g>
    );
  };
}

export default function TimelinePage() {
  const authReady = useAuthGuard();
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [bibleEntries, setBibleEntries] = useState<BibleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<LanedEvent | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [eventsRes, bibleRes] = await Promise.all([
        api.get<TimelineEvent[]>("/timeline"),
        api.get<BibleEntry[]>("/bible"),
      ]);
      setEvents(eventsRes.data);
      setBibleEntries(bibleRes.data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load the timeline right now."));
    } finally {
      setLoading(false);
    }
  }

  const lanedEvents = useMemo(() => assignLanes(events), [events]);
  const maxLane = useMemo(() => lanedEvents.reduce((max, e) => Math.max(max, e.lane), 0), [lanedEvents]);
  const chartWidth = Math.max(800, lanedEvents.length * 90);

  const linkedEntryForSelected = useMemo(() => {
    if (!selectedEvent?.linkedEntryId) return null;
    return bibleEntries.find((e) => e.id === selectedEvent.linkedEntryId) ?? null;
  }, [selectedEvent, bibleEntries]);

  if (!authReady) return null;

  return (
    <AppShell title="Timeline" description="Every event in your chronology, in order.">
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add event
        </Button>
      </div>

      {loading ? (
        <div className="flex h-72 items-center justify-center rounded-lg border border-border bg-card">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : events.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="Add the first event in your chronology — you can link it to a character or lore entry."
          action={
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add event
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card p-4">
          <div style={{ width: chartWidth, height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={lanedEvents} margin={{ top: 20, right: 24, bottom: 8, left: 16 }}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dateValue"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={formatDateTick}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                />
                <YAxis dataKey="lane" type="number" domain={[-0.5, maxLane + 0.5]} hide />
                <Tooltip content={<EventTooltip />} cursor={{ stroke: "hsl(var(--border))" }} />
                <Scatter data={lanedEvents} dataKey="lane" shape={renderNode(setSelectedEvent)} />
                <Brush
                  dataKey="dateValue"
                  height={26}
                  travellerWidth={10}
                  stroke="hsl(var(--primary))"
                  fill="hsl(var(--card))"
                  tickFormatter={formatDateTick}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Node detail dialog */}
      <Dialog open={!!selectedEvent} onOpenChange={(open) => !open && setSelectedEvent(null)}>
        <DialogContent className="sm:max-w-md">
          {selectedEvent && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedEvent.title}</DialogTitle>
                <DialogDescription>
                  {selectedEvent.date}
                  {selectedEvent.era ? ` · ${selectedEvent.era}` : ""}
                </DialogDescription>
              </DialogHeader>
              <p className="text-sm leading-relaxed text-foreground">{selectedEvent.description}</p>
              {linkedEntryForSelected ? (
                <div className="rounded-md border border-secondary/30 bg-secondary/5 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-secondary">
                    <ScrollText className="h-3.5 w-3.5" />
                    Linked {linkedEntryForSelected.type} entry
                  </p>
                  <p className="mt-1 font-medium">{linkedEntryForSelected.name}</p>
                  <p className="text-sm text-muted-foreground">{linkedEntryForSelected.summary}</p>
                </div>
              ) : selectedEvent.linkedEntryName ? (
                <p className="text-xs text-muted-foreground">Linked to {selectedEvent.linkedEntryName}</p>
              ) : null}
            </>
          )}
        </DialogContent>
      </Dialog>

      <AddEventDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        bibleEntries={bibleEntries}
        onCreated={(event) => setEvents((prev) => [...prev, event])}
      />
    </AppShell>
  );
}

function AddEventDialog({
  open,
  onOpenChange,
  bibleEntries,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bibleEntries: BibleEntry[];
  onCreated: (event: TimelineEvent) => void;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [era, setEra] = useState("");
  const [description, setDescription] = useState("");
  const [linkedEntryId, setLinkedEntryId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setTitle("");
    setDate("");
    setEra("");
    setDescription("");
    setLinkedEntryId("");
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await api.post<TimelineEvent>("/timeline", {
        title,
        date,
        era,
        description,
        linkedEntryId: linkedEntryId || undefined,
      });
      onCreated(data);
      onOpenChange(false);
      reset();
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't add this event. Please try again."));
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
          <DialogTitle>Add timeline event</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="event-title">Title</Label>
            <Input id="event-title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="event-date">Date</Label>
              <Input id="event-date" value={date} onChange={(e) => setDate(e.target.value)} placeholder="Year 412, Third Age" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-era">Era (optional)</Label>
              <Input id="event-era" value={era} onChange={(e) => setEra(e.target.value)} placeholder="The Long Winter" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="event-description">Description</Label>
            <Textarea id="event-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="event-linked">Link to a bible entry (optional)</Label>
            <Select value={linkedEntryId} onValueChange={(value) => setLinkedEntryId(value ?? "")}>
              <SelectTrigger id="event-linked">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                {bibleEntries.map((entry) => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {entry.name} <span className={cn("text-muted-foreground")}>· {entry.type}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !title.trim() || !date.trim()}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitting ? "Adding…" : "Add event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
