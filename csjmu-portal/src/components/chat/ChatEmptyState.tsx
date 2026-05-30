'use client';

import { Bot, Sparkles, GraduationCap, Calendar, FileQuestion } from "lucide-react";
import { motion } from "framer-motion";

interface ChatEmptyStateProps {
  onSuggestionClick: (text: string) => void;
}

const suggestions = [
  {
    icon: GraduationCap,
    title: "Syllabus Overview",
    prompt: "Give me a comprehensive summary of the CSE B.Tech syllabus for Semester 1",
    color: "text-primary",
  },
  {
    icon: Calendar,
    title: "Exam Schedule",
    prompt: "What are the upcoming exam dates and schedule?",
    color: "text-tertiary",
  },
  {
    icon: FileQuestion,
    title: "Course Details",
    prompt: "What are the credits and subjects for BCA Semester 4?",
    color: "text-secondary",
  },
  {
    icon: Sparkles,
    title: "Study Tips",
    prompt: "How should I prepare for the Operating Systems exam?",
    color: "text-amber-400",
  },
];

export default function ChatEmptyState({ onSuggestionClick }: ChatEmptyStateProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 select-none">
      {/* Animated orb */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative mb-8"
      >
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-container to-tertiary-container flex items-center justify-center shadow-2xl shadow-primary/20">
          <Bot size={36} className="text-white" />
        </div>
        <div className="absolute -inset-4 rounded-3xl bg-primary/10 blur-2xl -z-10" />
      </motion.div>

      {/* Title */}
      <motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.4 }}
        className="text-2xl font-bold text-white mb-2"
      >
        What can I help you with?
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.4 }}
        className="text-sm text-on-surface-variant mb-10 max-w-md text-center leading-relaxed"
      >
        I&apos;m your CSJMU Academic Assistant. Ask about your syllabus, course details, exam schedules, or study strategies.
      </motion.p>

      {/* Suggestion cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
        {suggestions.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + index * 0.08, duration: 0.35 }}
              onClick={() => onSuggestionClick(item.prompt)}
              className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] hover:border-white/[0.1] transition-all text-left cursor-pointer group"
            >
              <Icon size={18} className={`${item.color} shrink-0 mt-0.5 group-hover:scale-110 transition-transform`} />
              <div>
                <p className="text-sm font-medium text-on-surface">{item.title}</p>
                <p className="text-[11px] text-on-surface-variant/70 mt-0.5 line-clamp-2">{item.prompt}</p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
