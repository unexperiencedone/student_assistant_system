'use client';

import { useState, useEffect } from "react";
import { 
  CalendarRange, 
  Clock, 
  Sparkles, 
  BookOpen, 
  Award, 
  CheckSquare, 
  Info,
  Calendar,
  ChevronRight,
  AlertTriangle
} from "lucide-react";

type Course = {
  id: number;
  course_code: string;
  course_title: string;
  credits: number;
};

export default function StudyPlannerPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [programme, setProgramme] = useState("");
  const [semester, setSemester] = useState<number>(1);
  const [days, setDays] = useState<number>(5);
  const [compiling, setCompiling] = useState(false);
  const [studyPlan, setStudyPlan] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const rawProfile = localStorage.getItem("csjmu_profile");
    if (rawProfile) {
      try {
        const profile = JSON.parse(rawProfile);
        setProgramme(profile.programme_code || "BCA");
        setSemester(Number(profile.semester || 1));
        fetchCourses(profile.programme_code || "BCA", Number(profile.semester || 1));
      } catch (err) {
        console.error("Failed to parse student profile:", err);
        setLoading(false);
      }
    } else {
      setLoading(false);
    }

    // Load existing study plan if any
    const savedPlan = localStorage.getItem("csjmu_study_plan");
    if (savedPlan) {
      setStudyPlan(savedPlan);
    }
    const savedDays = localStorage.getItem("csjmu_study_days");
    if (savedDays) {
      setDays(Number(savedDays));
    }
  }, []);

  const fetchCourses = async (progCode: string, semNum: number) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/courses?programme_code=${progCode}&semester=${semNum}`);
      const data = await res.json();
      if (res.ok) {
        setCourses(data.courses || []);
      }
    } catch (err) {
      console.error("Failed to load courses:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (days <= 1) {
      setErrorMsg("Days left must be at least 2. The final day is reserved for revision!");
      return;
    }
    setErrorMsg("");
    setCompiling(true);
    try {
      const res = await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programme_code: programme,
          semester: semester,
          days: days
        })
      });
      const data = await res.json();
      if (res.ok && data.plan) {
        setStudyPlan(data.plan);
        localStorage.setItem("csjmu_study_plan", data.plan);
        localStorage.setItem("csjmu_study_days", String(days));
      } else {
        setErrorMsg(data.error || "Failed to generate study plan.");
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Error connecting to server. Please try again.");
    } finally {
      setCompiling(false);
    }
  };

  const clearSavedPlan = () => {
    setStudyPlan("");
    localStorage.removeItem("csjmu_study_plan");
    localStorage.removeItem("csjmu_study_days");
  };

  // Mathematical distribution metrics
  const totalCourses = courses.length;
  const totalUnits = totalCourses * 5; // Each course in CSJMU syllabus has 5 units
  const studyPhaseDays = Math.max(1, days - 1);
  const workloadPerDay = Math.ceil(totalUnits / studyPhaseDays);

  // Simple client-side Markdown rendering helpers
  const renderInlineFormatting = (text: string) => {
    const parts = text.split("**");
    return parts.map((part, i) => {
      if (i % 2 === 1) {
        return <strong key={i} className="text-white font-bold">{part}</strong>;
      }
      return part;
    });
  };

  const parseMarkdown = (mdText: string) => {
    const lines = mdText.split("\n");
    return lines.map((line, index) => {
      const text = line.trim();
      if (!text) return <div key={index} className="h-2" />;

      // Checklist item: - [ ] or - [x]
      if (text.startsWith("- [ ]") || text.startsWith("- [x]")) {
        const checked = text.startsWith("- [x]");
        const content = text.slice(5).trim();
        return (
          <div key={index} className="flex items-start gap-3 my-2 text-sm text-slate-300">
            <input
              type="checkbox"
              defaultChecked={checked}
              className="mt-1 w-4 h-4 rounded border-white/20 bg-slate-900 text-primary focus:ring-0 cursor-pointer"
            />
            <span className={checked ? "line-through text-slate-500" : ""}>
              {renderInlineFormatting(content)}
            </span>
          </div>
        );
      }

      // Bullet item: * or -
      if (text.startsWith("* ") || text.startsWith("- ")) {
        const content = text.slice(2).trim();
        return (
          <li key={index} className="ml-5 list-disc my-1.5 text-sm text-slate-300 leading-relaxed">
            {renderInlineFormatting(content)}
          </li>
        );
      }

      // Headers: #, ##, ###
      if (text.startsWith("###")) {
        return (
          <h5 key={index} className="text-xs font-bold uppercase tracking-widest text-primary mt-4 mb-2 flex items-center gap-1.5 border-b border-white/5 pb-1 select-none">
            <ChevronRight size={12} className="text-primary" />
            {renderInlineFormatting(text.slice(3).trim())}
          </h5>
        );
      }
      if (text.startsWith("##")) {
        return (
          <h4 key={index} className="text-base font-extrabold text-white mt-6 mb-3 select-none">
            {renderInlineFormatting(text.slice(2).trim())}
          </h4>
        );
      }
      if (text.startsWith("#")) {
        return (
          <h3 key={index} className="text-lg font-black text-white mt-8 mb-4 border-b border-white/10 pb-2 select-none">
            {renderInlineFormatting(text.slice(1).trim())}
          </h3>
        );
      }

      // Plain paragraphs
      return (
        <p key={index} className="text-sm text-slate-300 leading-relaxed my-2">
          {renderInlineFormatting(text)}
        </p>
      );
    });
  };

  return (
    <div className="space-y-6 pt-4 pb-12">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Input Configuration Column */}
        <div className="space-y-6 lg:col-span-1">
          <div className="glass-card rounded-[2rem] p-6 space-y-6 border border-white/5 bg-[#0b1326]/50">
            <div className="flex items-center gap-2 border-b border-white/5 pb-4 select-none">
              <CalendarRange className="text-primary" size={24} />
              <div>
                <h3 className="text-lg font-bold text-white">Sessional Prep Config</h3>
                <p className="text-xs text-on-surface-variant">Setup your study time horizon</p>
              </div>
            </div>

            {/* Days Left input */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 select-none">
                Days Until Exam (D)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="2"
                  max="60"
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm font-semibold"
                />
                <span className="text-xs text-slate-400 font-medium shrink-0">days left</span>
              </div>
              <p className="text-[10px] text-slate-500 select-none">Must be at least 2 days.</p>
            </div>

            {/* Program overview */}
            <div className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between select-none">
                <span className="text-slate-400 font-bold uppercase tracking-wider">Programme</span>
                <span className="text-white font-semibold">{programme || "Loading..."}</span>
              </div>
              <div className="flex justify-between select-none">
                <span className="text-slate-400 font-bold uppercase tracking-wider">Semester</span>
                <span className="text-white font-semibold">{semester}</span>
              </div>
              <div className="flex justify-between select-none">
                <span className="text-slate-400 font-bold uppercase tracking-wider">Total Courses</span>
                <span className="text-white font-semibold">{totalCourses}</span>
              </div>
            </div>

            {/* Warning Message if any */}
            {errorMsg && (
              <div className="p-4 bg-error/10 border border-error/25 rounded-2xl flex gap-2 text-xs text-rose-400 leading-relaxed select-none">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Compile button */}
            <button
              onClick={handleGeneratePlan}
              disabled={compiling || loading || totalCourses === 0}
              className="w-full accent-gradient py-3.5 text-white text-xs font-bold rounded-xl hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer select-none"
            >
              <Sparkles size={14} className={compiling ? "animate-spin" : ""} />
              <span>{compiling ? "Compiling Syllabus..." : "Compile AI Study Planner"}</span>
            </button>
          </div>

          {/* Mathematical Distribution Panel */}
          {totalCourses > 0 && (
            <div className="glass-card rounded-[2rem] p-6 space-y-4 border border-white/5 bg-[#0b1326]/50">
              <h4 className="text-xs uppercase tracking-[0.24em] text-on-surface-variant font-bold select-none flex items-center gap-1.5">
                <Info size={14} /> Workload Math
              </h4>
              <div className="grid gap-3 text-xs leading-relaxed">
                <div className="p-3 bg-white/5 border border-white/5 rounded-xl">
                  <p className="text-slate-400 font-bold uppercase tracking-wider select-none mb-1">Study Phase (Days 1 to {studyPhaseDays})</p>
                  <p className="text-slate-300">
                    Distribute <strong className="text-white">{totalUnits} units</strong> (5 units per course) over {studyPhaseDays} days.
                  </p>
                  <p className="text-primary font-bold mt-1">
                    Daily Workload: {workloadPerDay} unit(s) / day.
                  </p>
                </div>
                <div className="p-3 bg-white/5 border border-white/5 rounded-xl">
                  <p className="text-slate-400 font-bold uppercase tracking-wider select-none mb-1">Revision Phase (Day {days})</p>
                  <p className="text-slate-300">
                    The final day is reserved <strong className="text-white">entirely</strong> for mock exams and final reviews.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Study Plan Display Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card rounded-[2rem] p-6 border border-white/5 bg-[#0b1326]/50 relative min-h-[400px] flex flex-col justify-start">
            <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-4 select-none">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CheckSquare className="text-primary" size={20} />
                Sessional study calendar & checklist
              </h3>
              {studyPlan && (
                <button
                  onClick={clearSavedPlan}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-all cursor-pointer"
                >
                  Clear Plan
                </button>
              )}
            </div>

            {loading ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 italic">
                <BookOpen size={36} className="text-slate-700 mb-2 animate-bounce" />
                Retrieving semester syllabus...
              </div>
            ) : compiling ? (
              <div className="flex-1 flex flex-col items-center justify-center space-y-4">
                <div className="relative w-12 h-12">
                  <div className="absolute inset-0 rounded-full border-4 border-primary/20 animate-pulse" />
                  <div className="absolute inset-0 rounded-full border-4 border-t-primary animate-spin" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold text-white">Generating study plan via AWS Bedrock...</p>
                  <p className="text-xs text-on-surface-variant mt-1 animate-pulse">Running sessional workload parser</p>
                </div>
              </div>
            ) : studyPlan ? (
              <div className="space-y-4 max-h-[calc(100vh-280px)] overflow-y-auto pr-2 no-scrollbar">
                {parseMarkdown(studyPlan)}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-center p-8 select-none">
                <Award size={48} className="text-white/10 mb-4" />
                <p className="text-sm font-semibold text-white mb-1">No AI study calendar compiled yet</p>
                <p className="text-xs text-slate-500 max-w-sm">
                  Configure your exam prep days on the left and click Compile to run the master academic study coordinator.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
