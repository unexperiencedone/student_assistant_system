'use client';

import { useState, useEffect } from "react";
import { Calculator, HelpCircle, CheckCircle, AlertTriangle } from "lucide-react";

type Course = {
  id: number;
  course_code: string;
  course_title: string;
  credits: number;
  periods_l: number;
  periods_t: number;
  periods_p: number;
};

const GRADE_POINTS: Record<string, number> = {
  "O": 10, "A+": 9, "A": 8, "B+": 7, "B": 6, "C": 5, "P": 4, "F": 0
};

export default function GPAPredictorPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [programme, setProgramme] = useState("");
  const [semester, setSemester] = useState<number>(1);
  
  // Grade tracking state: course_code -> grade point (number)
  const [securedGrades, setSecuredGrades] = useState<Record<string, number>>({});
  const [targetSgpa, setTargetSgpa] = useState("");
  const [solverResult, setSolverResult] = useState<React.ReactNode | null>(null);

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

    // Load saved grades
    const saved = localStorage.getItem("csjmu_gpa_grades");
    if (saved) {
      try {
        setSecuredGrades(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load saved grades:", e);
      }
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

  const handleGradeChange = (courseCode: string, valStr: string) => {
    const updated = { ...securedGrades };
    if (valStr === "pending") {
      delete updated[courseCode];
    } else {
      updated[courseCode] = Number(valStr);
    }
    setSecuredGrades(updated);
    localStorage.setItem("csjmu_gpa_grades", JSON.stringify(updated));
    setSolverResult(null); // Clear solver results when grades change
  };

  // Real-time SGPA calculation
  let totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
  let gradedCredits = 0;
  let securedPoints = 0;

  courses.forEach((c) => {
    const gp = securedGrades[c.course_code];
    if (gp !== undefined) {
      gradedCredits += c.credits;
      securedPoints += gp * c.credits;
    }
  });

  const estimatedSgpa = gradedCredits > 0 ? (securedPoints / gradedCredits).toFixed(2) : "0.00";

  // GPA Back-Solver
  const handleSolveGPA = (e: React.FormEvent) => {
    e.preventDefault();
    const targetVal = parseFloat(targetSgpa);
    
    if (isNaN(targetVal) || targetVal < 4.0 || targetVal > 10.0) {
      setSolverResult(
        <p className="text-rose-400 font-semibold flex items-center gap-1">
          <AlertTriangle size={14} /> Enter a valid target SGPA between 4.0 and 10.0.
        </p>
      );
      return;
    }

    if (courses.length === 0) {
      setSolverResult(<p className="text-rose-400">No courses loaded to solve.</p>);
      return;
    }

    let allSecuredPoints = 0;
    let unsolvedCredits = 0;
    let unsolvedCourses: Course[] = [];

    courses.forEach((c) => {
      const gp = securedGrades[c.course_code];
      if (gp !== undefined) {
        allSecuredPoints += gp * c.credits;
      } else {
        unsolvedCredits += c.credits;
        unsolvedCourses.push(c);
      }
    });

    const totalPointsNeeded = targetVal * totalCredits;
    const pointsRemaining = totalPointsNeeded - allSecuredPoints;

    if (unsolvedCourses.length === 0) {
      const actualSgpa = allSecuredPoints / totalCredits;
      setSolverResult(
        <div className="space-y-1.5 text-xs text-slate-300">
          <p className="text-green-400 font-bold flex items-center gap-1.5">
            <CheckCircle size={14} /> All courses graded!
          </p>
          <p>Your calculated SGPA is <strong className="text-white">{actualSgpa.toFixed(2)}</strong>. Your target was <strong className="text-white">{targetVal.toFixed(2)}</strong>.</p>
        </div>
      );
      return;
    }

    const avgNeeded = pointsRemaining / unsolvedCredits;

    if (avgNeeded > 10.0) {
      const maxSgpa = (allSecuredPoints + unsolvedCredits * 10) / totalCredits;
      setSolverResult(
        <div className="space-y-2 text-xs">
          <p className="text-rose-400 font-bold flex items-center gap-1.5">
            <AlertTriangle size={14} /> Target Impossible!
          </p>
          <p className="text-slate-400 leading-relaxed">
            Even with perfect O grades (10.0 GP) in the remaining {unsolvedCredits} unsolved credits, the maximum SGPA you can reach is <strong className="text-white">{maxSgpa.toFixed(2)}</strong>.
          </p>
        </div>
      );
    } else if (avgNeeded <= 4.0) {
      setSolverResult(
        <div className="space-y-2 text-xs">
          <p className="text-green-400 font-bold flex items-center gap-1.5">
            <CheckCircle size={14} /> Safe Zone Secured!
          </p>
          <p className="text-slate-400 leading-relaxed">
            You only need minimum passing P grades (Average GP: 4.0) in the remaining {unsolvedCredits} credits to secure your target SGPA goal.
          </p>
        </div>
      );
    } else {
      const targetInt = Math.ceil(avgNeeded);
      const lowerInt = Math.floor(avgNeeded);
      
      const getGradeName = (pt: number) => {
        return Object.keys(GRADE_POINTS).find(key => GRADE_POINTS[key] === pt) || "Pass";
      };

      const targetGrade = getGradeName(targetInt);
      const lowerGrade = getGradeName(lowerInt);

      setSolverResult(
        <div className="space-y-3 text-xs leading-relaxed">
          <p className="text-primary font-bold">
            Average Grade Point Required: {avgNeeded.toFixed(2)}
          </p>
          <div className="space-y-2 text-slate-300">
            <p>🎯 <strong className="text-white">Optimal Path:</strong> Secure at least <strong className="text-primary">{targetGrade}</strong> in all remaining courses.</p>
            <p>⚡ <strong className="text-white">Tiered Path:</strong> Aim for <strong className="text-primary">{targetGrade}</strong> in high-credit subjects, and you can afford a <strong className="text-primary">{lowerGrade}</strong> in lower-credit subjects or lab courses.</p>
          </div>
        </div>
      );
    }
  };

  return (
    <div className="space-y-6 pt-4 pb-12">
      <div className="glass-card rounded-[2rem] p-6 space-y-6 border border-white/5 bg-[#0b1326]/50">
        <div className="flex justify-between items-center border-b border-white/5 pb-4 select-none">
          <div className="flex items-center gap-2">
            <Calculator className="text-primary" size={24} />
            <div>
              <h3 className="text-lg font-bold text-white">Credit-Weighted GPA Predictor & Optimizer</h3>
              <p className="text-xs text-on-surface-variant">Verify grade scenarios and compute required target grade points.</p>
            </div>
          </div>
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider bg-white/5 px-3 py-1 rounded-full border border-white/5">
            CSJMU 10-Point Scale
          </span>
        </div>

        {/* Real-time Statistics Banner */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl">
            <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">Estimated SGPA</p>
            <p className="text-3xl font-extrabold text-white">{estimatedSgpa}</p>
            <p className="text-[10px] text-slate-500 mt-1">Calculated from {gradedCredits} of {totalCredits} credits.</p>
          </div>
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl">
            <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">Graded / Total Credits</p>
            <p className="text-3xl font-extrabold text-white">{gradedCredits} / {totalCredits}</p>
            <p className="text-[10px] text-slate-500 mt-1">{totalCredits - gradedCredits} credits pending expected grades.</p>
          </div>
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl sm:col-span-2 lg:col-span-1">
            <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">Program Details</p>
            <p className="text-xl font-bold text-white truncate">{programme}</p>
            <p className="text-[10px] text-slate-500 mt-1">Semester {semester} workload.</p>
          </div>
        </div>

        {/* Table of Course details */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead>
              <tr className="text-slate-400 font-bold border-b border-white/5 uppercase tracking-wider select-none">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Course Title</th>
                <th className="py-3 px-4 text-center">Credits</th>
                <th className="py-3 px-4 text-center">L - T - P</th>
                <th className="py-3 px-4">Secure / Expected Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 italic">
                    Retrieving sessional courses...
                  </td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 italic">
                    No courses found for program {programme} Semester {semester}.
                  </td>
                </tr>
              ) : (
                courses.map((course) => {
                  const savedGP = securedGrades[course.course_code];
                  return (
                    <tr key={course.id} className="border-b border-white/5 text-slate-300 hover:bg-white/5 transition-all">
                      <td className="py-4 px-4 font-mono font-bold text-white">{course.course_code}</td>
                      <td className="py-4 px-4 font-medium">{course.course_title}</td>
                      <td className="py-4 px-4 text-center font-bold text-white">{course.credits}</td>
                      <td className="py-4 px-4 text-center text-slate-500 font-mono">
                        {course.periods_l} - {course.periods_t} - {course.periods_p}
                      </td>
                      <td className="py-4 px-4">
                        <select
                          value={savedGP === undefined ? "pending" : savedGP}
                          onChange={(e) => handleGradeChange(course.course_code, e.target.value)}
                          className="px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-xs outline-none text-white focus:border-primary cursor-pointer w-40"
                        >
                          <option value="pending">Pending / Study</option>
                          <option value="10">O (Outstanding - 10)</option>
                          <option value="9">A+ (Excellent - 9)</option>
                          <option value="8">A (Very Good - 8)</option>
                          <option value="7">B+ (Good - 7)</option>
                          <option value="6">B (Above Average - 6)</option>
                          <option value="5">C (Average - 5)</option>
                          <option value="4">P (Pass - 4)</option>
                          <option value="0">F (Fail - 0)</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Back-Solver Optimizer Panel */}
        <div className="grid gap-6 md:grid-cols-3 pt-6 border-t border-white/5 items-start">
          <form onSubmit={handleSolveGPA} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-2 select-none">
                Target SGPA Goal
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="4.00"
                  max="10.00"
                  value={targetSgpa}
                  onChange={(e) => setTargetSgpa(e.target.value)}
                  placeholder="e.g. 8.50"
                  required
                  className="flex-grow px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm placeholder:text-slate-600"
                />
                <button
                  type="submit"
                  className="px-5 bg-primary hover:brightness-110 rounded-xl text-xs font-bold text-white transition-all shadow-md cursor-pointer select-none"
                >
                  Solve
                </button>
              </div>
              <p className="text-[10px] text-slate-500 mt-1 select-none">Calculates required grades across remaining credits.</p>
            </div>
          </form>

          <div className="md:col-span-2 glass-surface rounded-2xl p-5 border border-white/5 bg-[#0b1326]/30 relative min-h-[100px] flex flex-col justify-center">
            {solverResult ? (
              solverResult
            ) : (
              <p className="text-xs text-slate-500 italic select-none">
                Enter your target SGPA goal and click Solve to run the back-solver discrete optimization.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
