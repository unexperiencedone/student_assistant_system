'use client';

import { useState, useEffect } from "react";
import { 
  Plus, 
  AlertTriangle, 
  CheckCircle, 
  GraduationCap 
} from "lucide-react";

type AttendanceRecord = {
  id: string;
  status: string;
  date: string;
  subjects: {
    subject_name: string;
    programme_code: string;
    semester: number;
  } | null;
};

type SubjectStats = {
  name: string;
  present: number;
  absent: number;
  total: number;
  percentage: number;
};

export default function AttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [rollNumber, setRollNumber] = useState("");
  const [showLogModal, setShowLogModal] = useState(false);
  
  // Form state
  const [availableSubjects, setAvailableSubjects] = useState<{ id: number; subject_name: string }[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | "">("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [status, setStatus] = useState("present");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const roll = localStorage.getItem("csjmu_roll_number") || "";
    setRollNumber(roll);
    if (roll) {
      fetchAttendance(roll);
      fetchSubjects(roll);
    } else {
      setLoading(false);
    }
  }, []);

  const fetchSubjects = async (roll: string) => {
    try {
      const res = await fetch(`/api/subjects?roll_number=${roll}`);
      const data = await res.json();
      if (res.ok && data.subjects) {
        setAvailableSubjects(data.subjects);
        if (data.subjects.length > 0) {
          setSelectedSubjectId(data.subjects[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to fetch subjects:", err);
    }
  };

  const fetchAttendance = async (roll: string) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/attendance?roll_number=${roll}`);
      const data = await res.json();
      if (res.ok) {
        setRecords(data.attendance || []);
      }
    } catch (err) {
      console.error("Failed to fetch attendance:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rollNumber) return;

    setSubmitting(true);
    try {
      if (!selectedSubjectId) {
        alert("Please select a subject.");
        setSubmitting(false);
        return;
      }

      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roll_number: rollNumber,
          subject_id: Number(selectedSubjectId),
          date,
          status,
        }),
      });

      if (res.ok) {
        await fetchAttendance(rollNumber);
        setShowLogModal(false);
      } else {
        const data = await res.json();
        alert(data.error || "Failed to add record.");
      }
    } catch (err) {
      console.error(err);
      alert("Error logging attendance.");
    } finally {
      setSubmitting(false);
    }
  };

  // Group and compute metrics (aligned with availableSubjects to display all enrolled courses)
  const statsMap = new Map<string, SubjectStats & { id: number }>();
  
  availableSubjects.forEach((sub) => {
    statsMap.set(sub.subject_name, {
      id: sub.id,
      name: sub.subject_name,
      present: 0,
      absent: 0,
      total: 0,
      percentage: 0
    });
  });

  records.forEach((record) => {
    const name = record.subjects?.subject_name;
    if (!name) return;
    const existing = statsMap.get(name);
    if (existing) {
      if (record.status === "present") {
        existing.present += 1;
      } else if (record.status === "absent") {
        existing.absent += 1;
      }
      existing.total += 1;
      existing.percentage = existing.total ? Math.round((existing.present / existing.total) * 100) : 0;
    }
  });

  const subjectStatsList = Array.from(statsMap.values());
  const overallTotal = subjectStatsList.reduce((sum, s) => sum + s.total, 0);
  const overallPresent = subjectStatsList.reduce((sum, s) => sum + s.present, 0);
  const overallPercentage = overallTotal ? Math.round((overallPresent / overallTotal) * 100) : 0;
  const atRiskCount = subjectStatsList.filter(s => s.total > 0 && s.percentage < 75).length;

  const logQuickAttendance = async (subjectId: number, status: "present" | "absent") => {
    if (!rollNumber) return;
    try {
      const today = new Date().toISOString().split("T")[0];
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roll_number: rollNumber,
          subject_id: subjectId,
          date: today,
          status,
        }),
      });

      if (res.ok) {
        await fetchAttendance(rollNumber);
      } else {
        const data = await res.json();
        alert(data.error || "Failed to log attendance.");
      }
    } catch (err) {
      console.error("Quick log error:", err);
    }
  };

  return (
    <div className="space-y-6 pt-4 pb-12">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Card 1: Total Attendance */}
        <div className="glass-card rounded-[2rem] p-6 relative overflow-hidden border border-white/5">
          <p className="text-xs uppercase tracking-[0.24em] text-on-surface-variant mb-4 font-bold">Overall Average</p>
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                <path className="text-white/10" strokeWidth="3" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <path className="text-primary transition-all duration-500" strokeWidth="3" strokeDasharray={`${overallPercentage}, 100`} strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
              </svg>
              <span className="absolute text-sm font-bold text-white">{overallPercentage}%</span>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{overallPresent}/{overallTotal}</p>
              <p className="text-xs text-on-surface-variant">Lectures attended</p>
            </div>
          </div>
        </div>

        {/* Card 2: At-Risk subjects */}
        <div className="glass-card rounded-[2rem] p-6 relative overflow-hidden border border-white/5">
          <p className="text-xs uppercase tracking-[0.24em] text-on-surface-variant mb-4 font-bold">At-Risk Courses</p>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${atRiskCount > 0 ? "bg-error/20 text-error animate-pulse" : "bg-green-500/20 text-green-400"}`}>
              {atRiskCount > 0 ? <AlertTriangle size={24} /> : <CheckCircle size={24} />}
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{atRiskCount} Course{atRiskCount !== 1 ? "s" : ""}</p>
              <p className="text-xs text-on-surface-variant">{atRiskCount > 0 ? "Below 75% requirement" : "All courses secure"}</p>
            </div>
          </div>
        </div>

        {/* Card 3: Requirements Info */}
        <div className="glass-card rounded-[2rem] p-6 relative overflow-hidden border border-white/5">
          <p className="text-xs uppercase tracking-[0.24em] text-on-surface-variant mb-4 font-bold">University Threshold</p>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-tertiary/20 text-tertiary flex items-center justify-center">
              <GraduationCap size={24} />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">75% Min</p>
              <p className="text-xs text-on-surface-variant">Required for admit card generation</p>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Course breakdown & Log history */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: Course Stats list */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center select-none">
            <h3 className="text-lg font-bold text-white">Course Summary</h3>
            <button
              onClick={() => setShowLogModal(true)}
              className="accent-gradient px-4 py-2 rounded-xl text-xs font-semibold text-white hover:brightness-110 active:scale-95 transition-all flex items-center gap-1.5 shadow-lg"
            >
              <Plus size={14} />
              <span>Log Session</span>
            </button>
          </div>
          {loading ? (
            <div className="glass-card rounded-2xl p-6 text-center animate-pulse">
              <p className="text-sm text-on-surface-variant">Computing stats...</p>
            </div>
          ) : subjectStatsList.length === 0 ? (
            <div className="glass-card rounded-2xl p-6 text-center text-on-surface-variant">
              No course stats computed. Try logging attendance.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {subjectStatsList.map((stat, i) => {
                const belowThreshold = stat.total > 0 && stat.percentage < 75;
                
                // 75% Gatekeeping Logic calculations
                let safetyAdvice = "";
                if (stat.total === 0) {
                  safetyAdvice = "No lectures logged yet. Attend classes to establish safety records.";
                } else if (belowThreshold) {
                  const needed = Math.ceil(3 * stat.total - 4 * stat.present);
                  safetyAdvice = `⚠️ Below 75%! Attend the next ${needed} consecutive class(es).`;
                } else {
                  const skips = Math.floor((4 * stat.present - 3 * stat.total) / 3);
                  safetyAdvice = skips > 0
                    ? `✅ Safe skip margin: next ${skips} lecture(s).`
                    : "⚠️ On the margin. Do not miss the next lecture!";
                }

                return (
                  <div key={i} className="glass-card rounded-2xl p-5 border border-white/5 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <h4 className="text-sm font-bold text-white truncate max-w-[180px]">{stat.name}</h4>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${belowThreshold ? "bg-error/15 text-error" : "bg-green-500/15 text-green-400"}`}>
                          {stat.percentage}%
                        </span>
                      </div>
                      <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden mb-3">
                        <div
                          className={`h-full rounded-full transition-all ${belowThreshold ? "bg-error" : "bg-green-400"}`}
                          style={{ width: `${Math.min(stat.percentage, 100)}%` }}
                        />
                      </div>
                      <p className={`text-[10px] leading-relaxed mb-4 ${belowThreshold ? "text-rose-400 font-bold" : stat.total === 0 ? "text-slate-400" : "text-emerald-400 font-medium"}`}>
                        {safetyAdvice}
                      </p>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-on-surface-variant mb-3">
                        <span>Attended: {stat.present}/{stat.total}</span>
                        {belowThreshold ? (
                          <span className="text-error font-bold flex items-center gap-1">
                            At risk
                          </span>
                        ) : (
                          <span className="text-green-400 font-medium">Safe</span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => logQuickAttendance(stat.id, "present")}
                          className="py-1.5 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-lg text-[10px] font-semibold transition-all cursor-pointer text-center"
                        >
                          Present (+1)
                        </button>
                        <button
                          onClick={() => logQuickAttendance(stat.id, "absent")}
                          className="py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg text-[10px] font-semibold transition-all cursor-pointer text-center"
                        >
                          Absent (+1)
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Recent logs list */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white">Recent Log History</h3>
          <div className="glass-card rounded-3xl p-5 border border-white/5 max-h-[400px] overflow-y-auto space-y-3 no-scrollbar">
            {loading ? (
              <p className="text-sm text-on-surface-variant text-center">Loading logs...</p>
            ) : records.length === 0 ? (
              <p className="text-sm text-on-surface-variant text-center">No attendance logged yet.</p>
            ) : (
              records.map((rec) => (
                <div key={rec.id} className="p-3 bg-white/5 rounded-xl border border-white/5 flex justify-between items-center text-sm">
                  <div>
                    <p className="font-bold text-white truncate max-w-[130px]">{rec.subjects?.subject_name || "General class"}</p>
                    <p className="text-[11px] text-on-surface-variant mt-0.5">{new Date(rec.date).toLocaleDateString()}</p>
                  </div>
                  <span className={`text-[11px] font-bold px-2 py-1 rounded-full uppercase tracking-wider ${
                    rec.status === "present" ? "bg-green-500/20 text-green-200" : "bg-error/20 text-error"
                  }`}>
                    {rec.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Manual Attendance Log Modal Overlay */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="glass-card w-full max-w-md p-6 rounded-[2rem] border border-white/10 relative">
            <h3 className="text-xl font-bold text-white mb-4">Log Attendance Session</h3>
            <form onSubmit={handleAddRecord} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Subject Name</label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
                  className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
                >
                  {availableSubjects.length === 0 ? (
                    <option value="" disabled>Loading subjects...</option>
                  ) : (
                    availableSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.subject_name}</option>
                    ))
                  )}
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Lecture Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2 font-bold">Status</label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setStatus("present")}
                    className={`py-3 rounded-xl border text-sm font-semibold transition-all ${
                      status === "present"
                        ? "bg-green-500/20 border-green-500 text-green-300 shadow-md shadow-green-500/10"
                        : "border-white/10 hover:bg-white/5 text-on-surface-variant"
                    }`}
                  >
                    Present
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus("absent")}
                    className={`py-3 rounded-xl border text-sm font-semibold transition-all ${
                      status === "absent"
                        ? "bg-error/20 border-error text-error shadow-md shadow-error/10"
                        : "border-white/10 hover:bg-white/5 text-on-surface-variant"
                    }`}
                  >
                    Absent
                  </button>
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="flex-1 py-3 border border-white/10 hover:bg-white/5 text-on-surface-variant font-semibold rounded-xl text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 accent-gradient py-3 text-white font-semibold rounded-xl text-sm hover:brightness-110 active:scale-95 transition-all"
                >
                  {submitting ? "Logging..." : "Confirm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
