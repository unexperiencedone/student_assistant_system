'use client';

import { Bot } from "lucide-react";

export default function TypingIndicator() {
  return (
    <div className="flex gap-3 max-w-3xl items-start">
      {/* Bot Avatar */}
      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-gradient-to-br from-primary-container to-tertiary-container border border-white/10 shadow-lg">
        <Bot size={16} className="text-white" />
      </div>

      {/* Typing Bubble */}
      <div className="glass-surface px-5 py-4 rounded-2xl rounded-tl-sm">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <span className="typing-dot w-2 h-2 bg-primary/70 rounded-full" style={{ animationDelay: '0ms' }} />
            <span className="typing-dot w-2 h-2 bg-primary/70 rounded-full" style={{ animationDelay: '150ms' }} />
            <span className="typing-dot w-2 h-2 bg-primary/70 rounded-full" style={{ animationDelay: '300ms' }} />
          </div>
          <span className="text-[10px] uppercase tracking-widest font-semibold text-on-surface-variant select-none">
            Thinking
          </span>
        </div>
      </div>
    </div>
  );
}
