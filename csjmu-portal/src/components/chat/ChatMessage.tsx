'use client';

import { useState, useCallback } from "react";
import { 
  Bot, 
  User, 
  BookOpen, 
  FileText, 
  Link2, 
  Copy, 
  Check, 
  RefreshCw,
  AlertTriangle,
  Sparkles,
  Smile
} from "lucide-react";
import MarkdownRenderer from "./MarkdownRenderer";
import type { Source } from "@/types";

export interface ChatMessageData {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  sources?: Source[];
  created_at?: string;
  sentiment?: {
    mood: string;
    icon: "alert" | "sparkle" | "smile";
    color: string;
  };
}

interface ChatMessageProps {
  message: ChatMessageData;
  isLast?: boolean;
  onRegenerate?: () => void;
  onSourceClick?: (docId: string) => void;
}

const sentimentIcons = {
  alert: AlertTriangle,
  sparkle: Sparkles,
  smile: Smile,
};

function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

export default function ChatMessage({ message, isLast, onRegenerate, onSourceClick }: ChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [message.content]);

  const SentimentIcon = message.sentiment ? sentimentIcons[message.sentiment.icon] : null;

  return (
    <div className="group space-y-2">
      <div className={`flex gap-3 max-w-3xl ${isUser ? "ml-auto flex-row-reverse" : ""}`}>
        {/* Avatar */}
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border select-none mt-1 ${
            isUser
              ? "bg-surface-container-high border-white/5 text-on-surface-variant"
              : "bg-gradient-to-br from-primary-container to-tertiary-container border-transparent text-white shadow-lg"
          }`}
        >
          {isUser ? <User size={15} /> : <Bot size={15} />}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Role label + timestamp */}
          <div className={`flex items-center gap-2 mb-1.5 ${isUser ? "justify-end" : ""}`}>
            <span className="text-[11px] font-semibold text-on-surface-variant select-none">
              {isUser ? "You" : "CSJMU Assistant"}
            </span>
            {message.created_at && (
              <span className="text-[10px] text-on-surface-variant/50 select-none">
                {formatRelativeTime(message.created_at)}
              </span>
            )}
          </div>

          {/* Message bubble */}
          <div
            className={`px-4 py-3.5 rounded-2xl ${
              isUser
                ? "bg-primary-container/20 border border-primary/15 rounded-tr-sm text-on-surface"
                : "bg-white/[0.03] border border-white/[0.06] rounded-tl-sm text-on-surface"
            }`}
          >
            {isUser ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
            ) : (
              <MarkdownRenderer content={message.content} />
            )}

            {/* Citation Sources */}
            {message.sources && message.sources.length > 0 && (
              <div className="mt-4 pt-3 border-t border-white/5">
                <p className="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold flex items-center gap-1.5 mb-2 select-none">
                  <BookOpen size={11} /> Sources
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {message.sources.map((src, i) => (
                    <button
                      key={i}
                      onClick={() => onSourceClick?.(src.doc_id)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white/[0.04] border border-white/[0.06] rounded-lg shrink-0 hover:border-primary/30 hover:bg-white/[0.06] cursor-pointer transition-all"
                    >
                      {src.doc_type === "Syllabus" ? (
                        <FileText size={11} className="text-tertiary" />
                      ) : (
                        <Link2 size={11} className="text-tertiary" />
                      )}
                      <span className="text-[11px] font-medium text-on-surface max-w-[160px] truncate">
                        {src.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action buttons for assistant messages */}
          {!isUser && message.id !== "welcome" && (
            <div className="flex items-center gap-1 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] text-on-surface-variant hover:text-on-surface hover:bg-white/5 transition-all"
                title="Copy response"
              >
                {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              {isLast && onRegenerate && (
                <button
                  onClick={onRegenerate}
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] text-on-surface-variant hover:text-on-surface hover:bg-white/5 transition-all"
                  title="Regenerate response"
                >
                  <RefreshCw size={12} />
                  <span>Regenerate</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sentiment Badge */}
      {!isUser && message.sentiment && SentimentIcon && (
        <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} ml-11`}>
          <div className="px-3 py-1 bg-white/[0.03] border border-white/[0.06] rounded-full flex items-center gap-2 select-none">
            <SentimentIcon className={`w-3 h-3 ${message.sentiment.color}`} />
            <span className="text-[10px] text-on-surface-variant font-medium">
              {message.sentiment.mood}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
