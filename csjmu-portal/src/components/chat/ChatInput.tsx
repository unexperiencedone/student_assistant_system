'use client';

import { useRef, useEffect, useCallback } from "react";
import { Send, Loader2 } from "lucide-react";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  isLoading: boolean;
  isHinglish: boolean;
  onToggleHinglish: (val: boolean) => void;
}

export default function ChatInput({
  value,
  onChange,
  onSend,
  isLoading,
  isHinglish,
  onToggleHinglish,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 160; // ~5 rows
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [value]);

  // Focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!isLoading && value.trim()) {
          onSend();
        }
      }
    },
    [isLoading, value, onSend]
  );

  const charCount = value.length;
  const maxChars = 4000;

  return (
    <div className="w-full">
      <div className="max-w-3xl mx-auto">
        <div className="relative bg-white/[0.04] border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/20 transition-all focus-within:border-primary/30 focus-within:shadow-primary/5">
          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => {
              if (e.target.value.length <= maxChars) {
                onChange(e.target.value);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything about your syllabus..."
            disabled={isLoading}
            rows={1}
            className="w-full bg-transparent border-none outline-none resize-none px-4 pt-4 pb-2 text-on-surface placeholder:text-on-surface-variant/40 text-sm leading-relaxed focus:ring-0 disabled:opacity-50 disabled:cursor-not-allowed"
          />

          {/* Bottom row: Hinglish toggle + char count + send */}
          <div className="flex items-center justify-between px-3 pb-3">
            {/* Left: Hinglish toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleHinglish(!isHinglish)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wider transition-all ${
                  isHinglish
                    ? "bg-primary/15 text-primary border border-primary/20"
                    : "text-on-surface-variant hover:bg-white/5 border border-transparent"
                }`}
              >
                <span className="text-xs">🗣</span>
                <span>Hinglish</span>
              </button>
            </div>

            {/* Right: char count + send */}
            <div className="flex items-center gap-2">
              {charCount > 0 && (
                <span className={`text-[10px] font-mono select-none transition-colors ${
                  charCount > maxChars * 0.9 ? "text-error" : "text-on-surface-variant/40"
                }`}>
                  {charCount}/{maxChars}
                </span>
              )}
              <button
                type="button"
                onClick={onSend}
                disabled={isLoading || !value.trim()}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                  isLoading || !value.trim()
                    ? "bg-white/5 text-on-surface-variant/30 cursor-not-allowed"
                    : "bg-primary-container text-white shadow-lg hover:scale-105 active:scale-95 cursor-pointer"
                }`}
              >
                {isLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Send size={15} />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <p className="text-center text-[10px] text-on-surface-variant/30 mt-2 select-none">
          CSJMU Assistant can make mistakes. Verify important academic information.
        </p>
      </div>
    </div>
  );
}
