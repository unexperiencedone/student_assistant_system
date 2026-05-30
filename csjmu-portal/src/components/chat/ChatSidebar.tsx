'use client';

import { useState, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Search,
  MessageSquare,
  Pencil,
  Trash2,
  X,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { Conversation } from "@/types";

interface ChatSidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  isOpen: boolean;
  onToggle: () => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onDeleteChat: (id: string) => void;
}

function groupConversations(conversations: Conversation[]) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart.getTime() - 86400000);
  const weekStart = new Date(todayStart.getTime() - 7 * 86400000);

  const groups: { label: string; items: Conversation[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Previous 7 Days", items: [] },
    { label: "Older", items: [] },
  ];

  conversations.forEach((conv) => {
    const date = new Date(conv.updated_at);
    if (date >= todayStart) {
      groups[0].items.push(conv);
    } else if (date >= yesterdayStart) {
      groups[1].items.push(conv);
    } else if (date >= weekStart) {
      groups[2].items.push(conv);
    } else {
      groups[3].items.push(conv);
    }
  });

  return groups.filter((g) => g.items.length > 0);
}

export default function ChatSidebar({
  conversations,
  activeId,
  isOpen,
  onToggle,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onDeleteChat,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const editRef = useRef<HTMLInputElement>(null);

  // Focus edit input when editing
  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus();
      editRef.current.select();
    }
  }, [editingId]);

  // Filter conversations
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const q = searchQuery.toLowerCase();
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, searchQuery]);

  const grouped = useMemo(() => groupConversations(filteredConversations), [filteredConversations]);

  const handleStartRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const handleConfirmRename = () => {
    if (editingId && editTitle.trim()) {
      onRenameChat(editingId, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelRename = () => {
    setEditingId(null);
    setEditTitle("");
  };

  // ─── Desktop Sidebar ───
  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Header: New Chat + Collapse */}
      <div className="flex items-center gap-2 p-3 border-b border-white/5">
        <button
          onClick={onNewChat}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08] hover:bg-white/[0.08] text-on-surface text-sm font-medium transition-all active:scale-[0.97]"
        >
          <Plus size={16} />
          <span>New Chat</span>
        </button>
        <button
          onClick={onToggle}
          className="p-2.5 rounded-xl hover:bg-white/5 text-on-surface-variant transition-colors hidden md:flex"
          title="Toggle sidebar"
        >
          <PanelLeftClose size={18} />
        </button>
        <button
          onClick={onToggle}
          className="p-2.5 rounded-xl hover:bg-white/5 text-on-surface-variant transition-colors md:hidden"
          title="Close sidebar"
        >
          <X size={18} />
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.05]">
          <Search size={14} className="text-on-surface-variant/50 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats..."
            className="bg-transparent border-none outline-none text-sm text-on-surface placeholder:text-on-surface-variant/40 w-full focus:ring-0"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery("")} className="text-on-surface-variant/50 hover:text-on-surface">
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto px-2 pb-4 no-scrollbar">
        {grouped.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-on-surface-variant/40 select-none">
            <MessageSquare size={24} className="mb-2 opacity-40" />
            <p className="text-xs">
              {searchQuery ? "No matching chats" : "No conversations yet"}
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label} className="mb-3">
              <p className="text-[10px] uppercase tracking-widest font-bold text-on-surface-variant/40 px-3 py-2 select-none">
                {group.label}
              </p>
              {group.items.map((conv) => {
                const isActive = conv.id === activeId;
                const isEditing = conv.id === editingId;

                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center gap-1 px-2 py-1 rounded-lg transition-all cursor-pointer ${
                      isActive
                        ? "bg-white/[0.08] border border-white/[0.08]"
                        : "hover:bg-white/[0.04] border border-transparent"
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-1">
                        <input
                          ref={editRef}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleConfirmRename();
                            if (e.key === "Escape") handleCancelRename();
                          }}
                          className="flex-1 bg-white/[0.05] border border-primary/30 rounded-md px-2 py-1 text-sm text-on-surface outline-none focus:ring-1 focus:ring-primary/30"
                          maxLength={100}
                        />
                        <button
                          onClick={handleConfirmRename}
                          className="p-1 rounded hover:bg-white/10 text-green-400"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          onClick={handleCancelRename}
                          className="p-1 rounded hover:bg-white/10 text-on-surface-variant"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => onSelectChat(conv.id)}
                          className="flex-1 flex items-center gap-2.5 py-1.5 px-1 min-w-0 text-left"
                        >
                          <MessageSquare
                            size={14}
                            className={`shrink-0 ${isActive ? "text-primary" : "text-on-surface-variant/50"}`}
                          />
                          <span
                            className={`text-sm truncate ${
                              isActive ? "text-white font-medium" : "text-on-surface-variant"
                            }`}
                          >
                            {conv.title}
                          </span>
                        </button>
                        {/* Hover actions */}
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartRename(conv);
                            }}
                            className="p-1 rounded hover:bg-white/10 text-on-surface-variant/60 hover:text-on-surface"
                            title="Rename"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteChat(conv.id);
                            }}
                            className="p-1 rounded hover:bg-error/10 text-on-surface-variant/60 hover:text-error"
                            title="Delete"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Collapsed toggle button (desktop) */}
      {!isOpen && (
        <button
          onClick={onToggle}
          className="hidden md:flex fixed left-2 top-[88px] z-30 p-2 rounded-lg bg-surface-container/80 backdrop-blur-sm border border-white/5 hover:bg-white/5 text-on-surface-variant transition-all"
          title="Open sidebar"
        >
          <PanelLeftOpen size={18} />
        </button>
      )}

      {/* Desktop Sidebar */}
      <AnimatePresence>
        {isOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="hidden md:flex flex-col h-full bg-surface-container-low/60 backdrop-blur-xl border-r border-white/[0.06] overflow-hidden shrink-0"
          >
            {sidebarContent}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile Overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={onToggle}
              className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -300, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="md:hidden fixed left-0 top-0 bottom-0 z-50 w-[280px] bg-surface-container/95 backdrop-blur-2xl border-r border-white/10 shadow-2xl"
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
