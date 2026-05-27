'use client';

import { useState, useEffect } from "react";
import { 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Calendar 
} from "lucide-react";

type AcademicEvent = {
  id: string;
  event_name: string;
  event_type: string;
  start_date: string;
  end_date: string;
  description: string;
  applies_to: string[];
};

export default function CalendarPage() {
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date(2026, 9, 1)); // Default displaying October 2026
  const [selectedEvent, setSelectedEvent] = useState<AcademicEvent | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/calendar");
      const data = await res.json();
      if (res.ok) {
        setEvents(data.events || []);
      }
    } catch (err) {
      console.error("Failed to load events:", err);
    } finally {
      setLoading(false);
    }
  };

  const changeMonth = (offset: number) => {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() + offset);
      return next;
    });
  };

  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();
  const monthName = currentDate.toLocaleString("en-US", { month: "long" });

  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
  const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();

  const daysArray = Array.from({ length: 42 }, (_, i) => {
    const dayNumber = i - firstDayIndex + 1;
    if (dayNumber > 0 && dayNumber <= totalDays) {
      return new Date(currentYear, currentMonth, dayNumber);
    }
    return null;
  });

  const getEventsForDay = (date: Date) => {
    return events.filter((ev) => {
      const evDate = new Date(ev.start_date);
      const matchesDate = (
        evDate.getDate() === date.getDate() &&
        evDate.getMonth() === date.getMonth() &&
        evDate.getFullYear() === date.getFullYear()
      );
      if (!matchesDate) return false;
      if (selectedCategory === "all") return true;
      if (selectedCategory === "other") {
        return !["exam", "holiday"].includes(ev.event_type.toLowerCase());
      }
      return ev.event_type.toLowerCase() === selectedCategory;
    });
  };

  const getEventBadgeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case "exam":
        return "bg-error/20 border-error text-rose-300";
      case "holiday":
        return "bg-amber-500/20 border-amber-500 text-amber-200";
      case "event":
      case "semester_start":
      case "semester_end":
        return "bg-primary/20 border-primary text-primary";
      default:
        return "bg-white/10 border-white/20 text-slate-300";
    }
  };

  const upcomingEvents = events
    .filter((ev) => {
      const evDate = new Date(ev.start_date);
      if (selectedCategory !== "all") {
        if (selectedCategory === "other") {
          if (["exam", "holiday"].includes(ev.event_type.toLowerCase())) return false;
        } else if (ev.event_type.toLowerCase() !== selectedCategory) {
          return false;
        }
      }
      // Show events relative to system date 2026-05-27
      return evDate >= new Date("2026-05-27");
    })
    .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-6 pt-4 pb-12">
      <div className="grid gap-6 xl:grid-cols-3">
        {/* Left/Middle Column: Calendar Grid */}
        <div className="xl:col-span-2 space-y-4">
          <div className="glass-card rounded-[2rem] p-6 border border-white/5 relative overflow-hidden bg-slate-950/60">
            {/* Calendar Controls */}
            <div className="flex justify-between items-center mb-6 select-none">
              <h2 className="text-xl font-bold text-white">
                {monthName} {currentYear}
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => changeMonth(-1)}
                  className="p-2 rounded-xl glass-surface hover:bg-white/10 transition-all active:scale-95 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  onClick={() => setCurrentDate(new Date(2026, 9, 1))}
                  className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded-xl text-xs font-semibold transition-all active:scale-95 text-white cursor-pointer"
                >
                  Reset (Oct '26)
                </button>
                <button
                  onClick={() => changeMonth(1)}
                  className="p-2 rounded-xl glass-surface hover:bg-white/10 transition-all active:scale-95 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            {/* Days Of Week Headers */}
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-2">
              <span className="text-rose-400">Sun</span>
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-2">
              {loading ? (
                Array.from({ length: 35 }).map((_, i) => (
                  <div key={i} className="aspect-square bg-white/5 rounded-xl animate-pulse" />
                ))
              ) : (
                daysArray.map((day, i) => {
                  if (!day) return <div key={i} className="aspect-square" />;

                  const dayEvents = getEventsForDay(day);
                  const isToday =
                    day.getDate() === 27 &&
                    day.getMonth() === 4 &&
                    day.getFullYear() === 2026;

                  return (
                    <div
                      key={i}
                      onClick={() => dayEvents.length > 0 && setSelectedEvent(dayEvents[0])}
                      className={`aspect-square p-2 rounded-xl border flex flex-col justify-between cursor-pointer transition-all ${
                        isToday
                          ? "bg-primary-container/20 border-primary shadow-md shadow-primary/10"
                          : dayEvents.length > 0
                          ? "bg-white/5 border-white/15 hover:bg-white/10"
                          : "bg-transparent border-transparent hover:bg-white/5"
                      }`}
                    >
                      <span className={`text-xs font-bold ${isToday ? "text-primary" : "text-white"}`}>
                        {day.getDate()}
                      </span>
                      <div className="flex flex-wrap gap-1 mt-1 justify-end">
                        {dayEvents.map((ev, idx) => {
                          let dotColor = "bg-primary";
                          if (ev.event_type.toLowerCase() === "exam") dotColor = "bg-rose-500";
                          else if (ev.event_type.toLowerCase() === "holiday") dotColor = "bg-amber-400";
                          return (
                            <div
                              key={idx}
                              className={`w-1.5 h-1.5 rounded-full ${dotColor}`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Filters, Inspector, Upcoming */}
        <div className="space-y-6">
          {/* Category Filters */}
          <div className="glass-card rounded-[2rem] p-6 border border-white/5 space-y-3">
            <h3 className="text-xs uppercase tracking-widest text-on-surface-variant font-bold mb-2">Category Filters</h3>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => setSelectedCategory("all")}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold text-left transition-all border ${
                  selectedCategory === "all"
                    ? "border-primary bg-primary/10 text-white"
                    : "border-white/5 hover:bg-white/5 text-slate-300"
                } flex items-center gap-2 cursor-pointer`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-primary" /> Show All Events
              </button>
              <button
                onClick={() => setSelectedCategory("exam")}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold text-left transition-all border ${
                  selectedCategory === "exam"
                    ? "border-rose-500 bg-rose-500/10 text-white"
                    : "border-white/5 hover:bg-white/5 text-slate-300"
                } flex items-center gap-2 cursor-pointer`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Academic Exams
              </button>
              <button
                onClick={() => setSelectedCategory("holiday")}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold text-left transition-all border ${
                  selectedCategory === "holiday"
                    ? "border-amber-500 bg-amber-500/10 text-white"
                    : "border-white/5 hover:bg-white/5 text-slate-300"
                } flex items-center gap-2 cursor-pointer`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Holidays & Festivals
              </button>
              <button
                onClick={() => setSelectedCategory("other")}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold text-left transition-all border ${
                  selectedCategory === "other"
                    ? "border-blue-500 bg-blue-500/10 text-white"
                    : "border-white/5 hover:bg-white/5 text-slate-300"
                } flex items-center gap-2 cursor-pointer`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Academic Milestones
              </button>
            </div>
          </div>

          {/* Selected Event Details Inspector */}
          {selectedEvent && (
            <div className="glass-card rounded-[2rem] p-6 border border-white/10 relative overflow-hidden bg-gradient-to-br from-primary-container/10 via-transparent to-transparent">
              <div className="flex justify-between items-start mb-4">
                <span className={`text-[10px] uppercase font-bold tracking-widest px-3 py-1 rounded-full border ${getEventBadgeColor(selectedEvent.event_type)}`}>
                  {selectedEvent.event_type}
                </span>
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="text-on-surface-variant hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <h3 className="text-lg font-bold text-white mb-2">{selectedEvent.event_name}</h3>
              <p className="text-xs text-on-surface-variant flex items-center gap-1.5 mb-4">
                <Calendar size={12} />
                {new Date(selectedEvent.start_date).toLocaleDateString("en-US", {
                  weekday: "short",
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </p>
              <p className="text-sm text-slate-300 leading-relaxed mb-4">
                {selectedEvent.description || "No description provided for this academic event."}
              </p>
              {selectedEvent.applies_to && selectedEvent.applies_to.length > 0 && (
                <div className="text-xs text-slate-400 bg-white/5 px-3 py-2 rounded-xl border border-white/5">
                  <strong>Applies to:</strong> {selectedEvent.applies_to.join(", ")}
                </div>
              )}
            </div>
          )}

          {/* Upcoming list */}
          <div className="glass-card rounded-[2rem] p-6 border border-white/5 relative overflow-hidden">
            <h3 className="text-sm uppercase tracking-[0.24em] text-on-surface-variant font-bold mb-4">
              Upcoming Schedule
            </h3>
            <div className="space-y-4">
              {loading ? (
                <p className="text-sm text-on-surface-variant">Gathering schedule...</p>
              ) : upcomingEvents.length === 0 ? (
                <p className="text-sm text-on-surface-variant">No scheduled events upcoming.</p>
              ) : (
                upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => setSelectedEvent(ev)}
                    className="p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/5 transition-all cursor-pointer flex justify-between items-center text-sm"
                  >
                    <div>
                      <h4 className="font-bold text-white truncate max-w-[150px]">{ev.event_name}</h4>
                      <p className="text-[11px] text-on-surface-variant mt-0.5">
                        {new Date(ev.start_date).toLocaleDateString()}
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getEventBadgeColor(ev.event_type)}`}>
                      {ev.event_type}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
