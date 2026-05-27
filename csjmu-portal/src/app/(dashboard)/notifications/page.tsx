'use client';

import { useState, useEffect } from "react";
import { Search } from "lucide-react";

type Notice = {
  id: string;
  title: string;
  summary: string;
  createdAt: string;
  read: boolean;
};

export default function NotificationsPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [rollNumber, setRollNumber] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const roll = localStorage.getItem("csjmu_roll_number") || "";
    setRollNumber(roll);
    fetchNotices(roll);
  }, []);

  const fetchNotices = async (roll: string) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/notifications?roll_number=${roll}`);
      const data = await res.json();
      if (res.ok) {
        setNotices(data.notices || []);
      }
    } catch (err) {
      console.error("Failed to load notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (docId: string) => {
    if (!rollNumber) return;

    // Optimistically update UI
    setNotices((prev) =>
      prev.map((n) => (n.id === docId ? { ...n, read: true } : n))
    );

    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roll_number: rollNumber, doc_id: docId }),
      });
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const handleMarkAllRead = async () => {
    if (!rollNumber) return;
    
    const unreadIds = notices.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    // Optimistically update UI
    setNotices((prev) => prev.map((n) => ({ ...n, read: true })));

    try {
      await Promise.all(
        unreadIds.map((id) =>
          fetch("/api/notifications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ roll_number: rollNumber, doc_id: id }),
          })
        )
      );
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const filteredNotices = notices.filter((n) => {
    const matchesSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.summary.toLowerCase().includes(search.toLowerCase());
    
    if (filter === "unread") {
      return matchesSearch && !n.read;
    }
    return matchesSearch;
  });

  const unreadCount = notices.filter((n) => !n.read).length;

  return (
    <div className="space-y-6 pt-4 pb-12">
      {/* Main Grid Layout */}
      <div className="grid gap-6 xl:grid-cols-3">
        {/* Left/Middle Column: Notifications List */}
        <div className="xl:col-span-2 space-y-4">
          
          {/* Search well and quick filter tabs */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="input-well rounded-2xl flex items-center px-4 py-2 group flex-grow">
              <Search className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search board updates..."
                className="bg-transparent border-none focus:ring-0 outline-none w-full text-white placeholder:text-on-surface-variant/50 text-sm"
              />
            </div>
            
            <div className="flex gap-2 items-center select-none shrink-0">
              <div className="flex bg-white/5 border border-white/10 rounded-2xl p-1">
                <button
                  onClick={() => setFilter("all")}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all ${
                    filter === "all" ? "bg-primary text-slate-950 font-bold" : "text-on-surface-variant hover:text-white"
                  }`}
                >
                  All Board
                </button>
                <button
                  onClick={() => setFilter("unread")}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all relative ${
                    filter === "unread" ? "bg-primary text-slate-950 font-bold" : "text-on-surface-variant hover:text-white"
                  }`}
                >
                  Unread
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-error text-white text-[9px] w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold">
                      {unreadCount}
                    </span>
                  )}
                </button>
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="px-4 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition-all select-none"
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {/* Catalog */}
          <div className="space-y-4">
            {loading ? (
              <div className="glass-card rounded-[2rem] p-8 text-center border border-white/5 animate-pulse">
                <p className="text-sm text-on-surface-variant">Accessing bulletin boards...</p>
              </div>
            ) : filteredNotices.length === 0 ? (
              <div className="glass-card rounded-[2rem] p-8 text-center text-on-surface-variant border border-white/5">
                No notifications to display.
              </div>
            ) : (
              filteredNotices.map((notice) => (
                <div
                  key={notice.id}
                  onClick={() => !notice.read && handleMarkAsRead(notice.id)}
                  className={`glass-card rounded-2xl p-5 border transition-all flex flex-col justify-between cursor-pointer ${
                    notice.read ? "border-white/5 bg-slate-950/40 opacity-80" : "border-primary/20 bg-slate-950/80 hover:border-primary/40 shadow-lg"
                  }`}
                >
                  <div className="flex justify-between items-start gap-2 mb-2 select-none">
                    <span className="text-[10px] text-on-surface-variant font-bold">
                      {notice.createdAt ? new Date(notice.createdAt).toLocaleDateString() : "Board notice"}
                    </span>
                    {!notice.read && (
                      <span className="text-[9px] bg-primary text-slate-950 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        New
                      </span>
                    )}
                  </div>
                  <h3 className={`text-base font-bold leading-snug mb-1 ${notice.read ? "text-slate-300" : "text-white"}`}>
                    {notice.title}
                  </h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-3">
                    {notice.summary}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Bulletin Stats */}
        <div className="space-y-6 select-none">
          <div className="glass-card rounded-[2rem] p-6 border border-white/5 bg-slate-950/60">
            <h3 className="text-sm uppercase tracking-[0.24em] text-on-surface-variant font-bold mb-4">
              Board Overview
            </h3>
            <div className="space-y-4 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-on-surface-variant">Indexed Notices</span>
                <span className="font-bold text-white">{notices.length}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-on-surface-variant">Pending Read</span>
                <span className="font-bold text-primary">{unreadCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
