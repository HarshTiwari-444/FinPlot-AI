import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Sparkles, Send, Trash2, Bot, AlertCircle, Lightbulb, ArrowUp } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { ChatMessageDTO } from "../types";
import { cn, initials } from "../lib/utils";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { PageTransition } from "../components/shared/PageTransition";

const DEFAULT_SUGGESTIONS = [
  "Why did my expenses increase this month?",
  "Where am I spending the most?",
  "How much can I save next month?",
  "Give me a budget for next month.",
  "Which expenses can I reduce?",
];

function TypingDots() {
  const reduce = useReducedMotion();
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-2 w-2 rounded-full bg-muted-foreground/70"
          animate={reduce ? undefined : { opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </div>
  );
}

function MessageBubble({ msg, userName, avatarUrl }: { msg: ChatMessageDTO; userName: string; avatarUrl: string | null }) {
  const isUser = msg.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex items-start gap-3", isUser && "flex-row-reverse")}
    >
      <Avatar className="h-8 w-8">
        {isUser ? (
          <>
            {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
            <AvatarFallback className="text-xs">{initials(userName)}</AvatarFallback>
          </>
        ) : (
          <AvatarFallback className="bg-brand-gradient">
            <Bot className="h-4 w-4" />
          </AvatarFallback>
        )}
      </Avatar>
      <div className={cn("max-w-[80%] space-y-1", isUser && "items-end text-right")}>
        <div
          className={cn(
            "inline-block whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm",
            isUser
              ? "rounded-tr-sm bg-primary text-primary-foreground"
              : "rounded-tl-sm border border-border/60 bg-card",
          )}
        >
          {msg.content}
        </div>
        {!isUser && msg.usedFallback && (
          <p className="text-[10px] text-muted-foreground">
            <Sparkles className="mr-1 inline h-2.5 w-2.5" />
            Computed directly from your data
          </p>
        )}
      </div>
    </motion.div>
  );
}

export default function AskMyMoney() {
  const { user, aiEnabled } = useAuth();
  const { success, error: toastError } = useToast();

  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Load persisted conversation on mount.
  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const res = await api.raw<{ messages: ChatMessageDTO[]; suggestions: string[] }>(
          "/ai/chat/history",
          { signal: ctrl.signal },
        );
        setMessages(res.messages);
        if (res.suggestions?.length) setSuggestions(res.suggestions);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          // A failed history load shouldn't block asking — start fresh.
          setMessages([]);
        }
      } finally {
        if (!ctrl.signal.aborted) setLoadingHistory(false);
      }
    })();
    return () => ctrl.abort();
  }, []);

  // Auto-scroll to the newest message.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || sending) return;
    setInput("");
    setSendError(null);

    const optimistic: ChatMessageDTO = {
      id: `local-${Date.now()}`,
      role: "user",
      content: q,
      usedFallback: false,
      createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    setSending(true);
    try {
      const res = await api.ai.chat(q);
      setMessages((m) => [...m, res.message]);
      if (res.suggestions?.length) setSuggestions(res.suggestions);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.status === 429
            ? "You're sending questions quickly — please wait a moment and try again."
            : err.message
          : "Couldn't reach the assistant. Please try again.";
      setSendError(message);
    } finally {
      setSending(false);
      taRef.current?.focus();
    }
  }

  async function handleClear() {
    setClearing(true);
    try {
      await api.ai.clear();
      setMessages([]);
      setSendError(null);
      success("Conversation cleared");
    } catch {
      toastError("Couldn't clear", "Please try again.");
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  const isEmpty = messages.length === 0 && !sending;

  return (
    <PageTransition>
      <div className="flex h-[calc(100dvh-9.5rem)] min-h-[440px] flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-glow">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight">Ask My Money</h1>
              <p className="text-xs text-muted-foreground">
                {aiEnabled
                  ? "Grounded in your real transactions, budgets & health score."
                  : "Answers computed directly from your data (AI key not configured)."}
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
              <Trash2 className="h-4 w-4" /> Clear
            </Button>
          )}
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto rounded-2xl border border-border/60 bg-background/30 p-4 sm:p-5"
        >
          {loadingHistory ? (
            <div className="flex h-full items-center justify-center">
              <TypingDots />
            </div>
          ) : isEmpty ? (
            <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow"
              >
                <Sparkles className="h-7 w-7" />
              </motion.div>
              <div className="space-y-1">
                <p className="font-display text-lg font-semibold">
                  Hi {user?.name?.split(" ")[0] ?? "there"}, ask me anything about your money
                </p>
                <p className="mx-auto max-w-md text-sm text-muted-foreground">
                  I analyze your actual transactions, budgets, and trends to give specific,
                  numbers-backed answers.
                </p>
              </div>
              <div className="flex max-w-lg flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => void send(s)}
                    className="focus-ring rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((m) => (
                <MessageBubble
                  key={m.id}
                  msg={m}
                  userName={user?.name ?? "You"}
                  avatarUrl={user?.avatarUrl ?? null}
                />
              ))}
              {/* Typing indicator */}
              <AnimatePresence>
                {sending && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-start gap-3"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-brand-gradient">
                        <Bot className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="rounded-2xl rounded-tl-sm border border-border/60 bg-card px-4 py-3">
                      <TypingDots />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </div>

        {/* Error */}
        {sendError && (
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">{sendError}</span>
            <button
              onClick={() => void send(messages[messages.length - 1]?.content ?? "")}
              className="font-medium underline underline-offset-2"
            >
              Retry
            </button>
          </div>
        )}

        {/* Suggestion chips (compact, when a conversation exists) */}
        {!isEmpty && !loadingHistory && (
          <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
            <Lightbulb className="h-3.5 w-3.5 shrink-0 text-warning" />
            {suggestions.slice(0, 4).map((s) => (
              <button
                key={s}
                onClick={() => void send(s)}
                disabled={sending}
                className="focus-ring shrink-0 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <div className="mt-3">
          <div className="flex items-end gap-2 rounded-2xl border border-border bg-card/60 p-2 shadow-card focus-within:border-primary/40">
            <textarea
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder="Ask about your spending, savings, budgets…"
              className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none"
            />
            <Button
              variant="gradient"
              size="icon"
              onClick={() => void send(input)}
              loading={sending}
              disabled={!input.trim() || sending}
              aria-label="Send"
            >
              {!sending && <ArrowUp className="h-4 w-4" />}
            </Button>
          </div>
          <p className="mt-1.5 px-1 text-center text-[10px] text-muted-foreground">
            FinPilot can make mistakes — verify important figures. Press Enter to send, Shift+Enter for a new line.
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear conversation?"
        description="This permanently deletes your chat history with FinPilot AI."
        confirmLabel="Clear"
        loading={clearing}
        onConfirm={handleClear}
      />
    </PageTransition>
  );
}
