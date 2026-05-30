'use client';

import { useState, useEffect, useRef, useCallback } from "react";
import { PanelLeftOpen } from "lucide-react";
import ChatSidebar from "@/components/chat/ChatSidebar";
import ChatMessage, { type ChatMessageData } from "@/components/chat/ChatMessage";
import ChatInput from "@/components/chat/ChatInput";
import ChatEmptyState from "@/components/chat/ChatEmptyState";
import TypingIndicator from "@/components/chat/TypingIndicator";
import DeleteConfirmDialog from "@/components/chat/DeleteConfirmDialog";
import type { Conversation, Source } from "@/types";

// ─── Sentiment analysis (preserved from original) ───
function analyzeSentiment(text: string) {
  const lower = text.toLowerCase();
  if (["fail", "difficult", "stress", "anxious", "hard"].some(w => lower.includes(w))) {
    return { mood: "Anxious / Concerned", icon: "alert" as const, color: "text-amber-400" };
  }
  if (["exam", "test", "date", "syllabus"].some(w => lower.includes(w))) {
    return { mood: "Focused / Inquiring", icon: "sparkle" as const, color: "text-blue-400" };
  }
  return { mood: "Calm / Curious", icon: "smile" as const, color: "text-green-400" };
}

export default function ChatPage() {
  // ─── State ───
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isHinglish, setIsHinglish] = useState(false);
  const [sessionId] = useState(() => Math.random().toString(36).substring(7));

  // Delete dialog state
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  // Refs
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasLoadedConversations = useRef(false);

  // ─── Load Hinglish preference ───
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsHinglish(localStorage.getItem("csjmu_hinglish") === "true");
    }
  }, []);

  // ─── Fetch conversations on mount ───
  useEffect(() => {
    if (hasLoadedConversations.current) return;
    hasLoadedConversations.current = true;

    const token = typeof window !== "undefined" ? localStorage.getItem("csjmu_token") : null;
    if (!token) return;

    fetch("/api/conversations", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.conversations) {
          setConversations(data.conversations);
        }
      })
      .catch((err) => console.error("Failed to load conversations:", err));
  }, []);

  // ─── Auto-scroll ───
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // ─── Responsive sidebar ───
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 768px)");
    if (mql.matches) setIsSidebarOpen(false);
  }, []);

  // ─── Get auth token helper ───
  const getToken = () => typeof window !== "undefined" ? localStorage.getItem("csjmu_token") : null;

  // ─── Create a new conversation ───
  const handleNewChat = useCallback(async () => {
    setActiveConversationId(null);
    setMessages([]);
    setInput("");
  }, []);

  // ─── Select a conversation ───
  const handleSelectChat = useCallback(async (id: string) => {
    if (id === activeConversationId) return;

    setActiveConversationId(id);
    setMessages([]);
    setIsLoading(true);

    try {
      const token = getToken();
      const res = await fetch(`/api/conversations/${id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();

      if (data.messages) {
        const mapped: ChatMessageData[] = data.messages.map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          sources: m.sources || [],
          created_at: m.created_at,
        }));
        setMessages(mapped);
      }
    } catch (err) {
      console.error("Failed to load conversation:", err);
    } finally {
      setIsLoading(false);
    }

    // Close mobile sidebar
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, [activeConversationId]);

  // ─── Rename a conversation ───
  const handleRenameChat = useCallback(async (id: string, title: string) => {
    // Optimistic update
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));

    try {
      const token = getToken();
      await fetch(`/api/conversations/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ title }),
      });
    } catch (err) {
      console.error("Failed to rename conversation:", err);
    }
  }, []);

  // ─── Delete a conversation ───
  const handleDeleteChat = useCallback((id: string) => {
    const conv = conversations.find((c) => c.id === id);
    setDeleteTarget({ id, title: conv?.title || "this chat" });
  }, [conversations]);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;

    // Optimistic update
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
    }
    setDeleteTarget(null);

    try {
      const token = getToken();
      await fetch(`/api/conversations/${id}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch (err) {
      console.error("Failed to delete conversation:", err);
    }
  }, [deleteTarget, activeConversationId]);

  // ─── Toggle Hinglish ───
  const handleToggleHinglish = useCallback((val: boolean) => {
    setIsHinglish(val);
    localStorage.setItem("csjmu_hinglish", String(val));
  }, []);

  // ─── Send message ───
  const handleSendMessage = useCallback(async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || isLoading) return;

    setInput("");
    const token = getToken();

    // If no active conversation, create one first
    let convId = activeConversationId;
    if (!convId) {
      try {
        const createRes = await fetch("/api/conversations", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ title: "New Chat" }),
        });
        const createData = await createRes.json();
        if (createData.conversation) {
          convId = createData.conversation.id;
          setActiveConversationId(convId);
          // Add to conversations list (optimistic — title will be updated later)
          setConversations((prev) => [createData.conversation, ...prev]);
        }
      } catch (err) {
        console.error("Failed to create conversation:", err);
      }
    }

    // Optimistic user message
    const userMsg: ChatMessageData = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    const startTime = Date.now();
    const sentiment = analyzeSentiment(text);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          query: text,
          hinglish: isHinglish,
          conversation_id: convId,
        }),
      });

      const data = await response.json();
      const endTime = Date.now();
      const responseTime = endTime - startTime;

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch response");
      }

      // Assistant message
      const assistantMsg: ChatMessageData = {
        id: data.assistant_message_id || `resp-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        sources: data.sources || [],
        created_at: new Date().toISOString(),
        sentiment: {
          mood: sentiment.mood,
          icon: sentiment.icon,
          color: sentiment.color,
        },
      };
      setMessages((prev) => [...prev, assistantMsg]);

      // Update conversation title if auto-generated
      if (data.updated_title && convId) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? { ...c, title: data.updated_title, updated_at: new Date().toISOString() }
              : c
          )
        );
      } else if (convId) {
        // Just update the timestamp
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId ? { ...c, updated_at: new Date().toISOString() } : c
          )
        );
      }

      // Log interaction for research (preserved from original)
      const rollNumber = localStorage.getItem("csjmu_roll_number") || "anonymous";
      let rollHash = rollNumber;
      if (typeof window !== "undefined" && window.crypto) {
        rollHash = rollNumber
          .split("")
          .reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0);
            return a & a;
          }, 0)
          .toString();
      }

      fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_hash: rollHash,
          session_id: sessionId,
          feature: "ai_chat",
          query_text: text,
          query_sentiment: sentiment.mood,
          query_sentiment_score: 1.0,
          response_time_ms: responseTime,
          retrieved_docs: data.sources?.map((s: Source) => s.doc_id) || [],
          clicked_link: false,
        }),
      }).catch(() => {});
    } catch (err: any) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Sorry, I ran into an error trying to connect to the assistant server. Please check your connection and try again.",
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, activeConversationId, isHinglish, sessionId]);

  // ─── Regenerate last response ───
  const handleRegenerate = useCallback(() => {
    // Find the last user message
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMsg) return;

    // Remove the last assistant message
    setMessages((prev) => {
      const idx = prev.length - 1;
      if (prev[idx]?.role === "assistant") {
        return prev.slice(0, idx);
      }
      return prev;
    });

    // Re-send
    handleSendMessage(lastUserMsg.content);
  }, [messages, handleSendMessage]);

  // ─── Source click handler ───
  const handleSourceClick = useCallback(async (docId: string) => {
    try {
      const rollNumber = localStorage.getItem("csjmu_roll_number") || "anonymous";
      let rollHash = rollNumber;
      if (typeof window !== "undefined" && window.crypto) {
        rollHash = rollNumber
          .split("")
          .reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0);
            return a & a;
          }, 0)
          .toString();
      }
      await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_hash: rollHash,
          session_id: sessionId,
          feature: "doc_link_click",
          query_text: `Clicked source document: ${docId}`,
          clicked_link: true,
        }),
      });
    } catch (err) {
      console.error("Failed to log link click:", err);
    }
  }, [sessionId]);

  // ─── Determine last assistant message index ───
  const lastAssistantIdx = messages.reduce(
    (acc, m, i) => (m.role === "assistant" ? i : acc),
    -1
  );

  const hasMessages = messages.length > 0;

  return (
    <>
      <div className="flex-1 flex h-[calc(100vh-80px)] overflow-hidden -mx-4 md:-mx-6 -mt-4">
        {/* Chat Sidebar */}
        <ChatSidebar
          conversations={conversations}
          activeId={activeConversationId}
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
          onNewChat={handleNewChat}
          onSelectChat={handleSelectChat}
          onRenameChat={handleRenameChat}
          onDeleteChat={handleDeleteChat}
        />

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {/* Mobile sidebar toggle */}
          {!isSidebarOpen && (
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden absolute left-3 top-3 z-20 p-2 rounded-lg bg-surface-container/80 backdrop-blur-sm border border-white/5 hover:bg-white/5 text-on-surface-variant"
            >
              <PanelLeftOpen size={18} />
            </button>
          )}

          {/* Messages Area or Empty State */}
          {!hasMessages && !isLoading ? (
            <ChatEmptyState
              onSuggestionClick={(prompt) => {
                setInput(prompt);
                handleSendMessage(prompt);
              }}
            />
          ) : (
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 md:px-6 py-6 chat-scrollbar"
            >
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.map((msg, idx) => (
                  <div key={msg.id} className="chat-message-in">
                    <ChatMessage
                      message={msg}
                      isLast={idx === lastAssistantIdx}
                      onRegenerate={idx === lastAssistantIdx ? handleRegenerate : undefined}
                      onSourceClick={handleSourceClick}
                    />
                  </div>
                ))}

                {/* Typing indicator */}
                {isLoading && (
                  <div className="chat-message-in">
                    <TypingIndicator />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sticky Input Area */}
          <div className="shrink-0 px-4 md:px-6 pb-4 pt-2 bg-gradient-to-t from-surface via-surface/80 to-transparent">
            <ChatInput
              value={input}
              onChange={setInput}
              onSend={() => handleSendMessage()}
              isLoading={isLoading}
              isHinglish={isHinglish}
              onToggleHinglish={handleToggleHinglish}
            />
          </div>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <DeleteConfirmDialog
        isOpen={!!deleteTarget}
        conversationTitle={deleteTarget?.title || ""}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
