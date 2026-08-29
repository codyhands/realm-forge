"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Send, Sparkles, Loader2, ScrollText, BookOpen } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { api, getErrorMessage } from "@/lib/api";
import { ErrorState, EmptyState } from "@/components/shared/ui-bits";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";

export default function AiChatPage() {
  const authReady = useAuthGuard();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!authReady) return;
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function loadHistory() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<ChatMessage[]>("/chat/history");
      setMessages(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load your chat history."));
    } finally {
      setLoading(false);
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const content = input.trim();
    if (!content || sending) return;

    const userMessage: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setSending(true);
    setSendError(null);

    try {
      const { data } = await api.post<ChatMessage>("/chat/messages", { message: content });
      setMessages((prev) => [...prev, data]);
    } catch (err) {
      setSendError(getErrorMessage(err, "The AI couldn't respond just now."));
    } finally {
      setSending(false);
    }
  }

  if (!authReady) return null;

  return (
    <AppShell title="AI Chat" description="Ask questions about your own story — every answer cites where it came from.">
      <div className="flex h-[calc(100vh-190px)] flex-col rounded-lg border border-border bg-card">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={loadHistory} />
          ) : messages.length === 0 ? (
            <EmptyState
              title="Ask your story something"
              description={'Try "What does Kestrel know about the Ashfall Pact by chapter twelve?"'}
            />
          ) : (
            <div className="space-y-4">
              {messages.map((message) => (
                <ChatBubble key={message.id} message={message} />
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="flex items-end gap-2 border-t border-border p-3">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder="Ask about a character, event, or piece of lore…"
            rows={1}
            className="max-h-32 min-h-[42px] resize-none"
          />
          <Button type="submit" size="icon" disabled={sending || !input.trim()} aria-label="Send message">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
        {sendError && <p className="border-t border-border px-4 py-2 text-xs text-destructive">{sendError}</p>}
      </div>
    </AppShell>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex flex-col gap-1.5", isUser ? "items-end" : "items-start")}>
      <div className="flex items-center gap-1.5">
        {!isUser && <Sparkles className="h-3.5 w-3.5 text-secondary" />}
        <span className="text-xs font-medium text-muted-foreground">{isUser ? "You" : "Realm Forge AI"}</span>
      </div>
      <div
        className={cn(
          "max-w-[85%] rounded-lg px-4 py-2.5 text-sm leading-relaxed sm:max-w-[70%]",
          isUser ? "bg-primary text-primary-foreground" : "border border-border bg-background"
        )}
      >
        {message.content}
      </div>
      {!isUser && message.citations && message.citations.length > 0 && (
        <div className="flex max-w-[85%] flex-wrap gap-1.5 sm:max-w-[70%]">
          {message.citations.map((c: { type: string; label: string }, i: number) => (
            <span
              key={i}
              className="flex items-center gap-1 rounded-full border border-secondary/30 bg-secondary/10 px-2 py-0.5 text-[11px] text-secondary"
            >
              {c.type === "chapter" ? <BookOpen className="h-3 w-3" /> : <ScrollText className="h-3 w-3" />}
              {c.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
