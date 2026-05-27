'use client';

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import { 
  Bell, 
  LogOut, 
  MessageSquare, 
  Award, 
  PieChart,
  Calculator,
  Calendar,
  CalendarRange
} from "lucide-react";

const routeConfig: Record<string, { title: string; subtitle: string }> = {
  "/chat": {
    title: "AI Assistant",
    subtitle: "Ask anything about your syllabus and course schedules.",
  },
  "/notifications": {
    title: "University Board",
    subtitle: "Official bulletin board and notices from the university.",
  },
  "/tests": {
    title: "AI Mock Tests",
    subtitle: "AI-generated practice quizzes from curriculum chunks.",
  },
  "/qpapers": {
    title: "Question Papers",
    subtitle: "Search, download, and contribute previous exam papers.",
  },
  "/attendance": {
    title: "Attendance Tracker",
    subtitle: "Track your lecture percentages and stay above 75% thresholds.",
  },
  "/calendar": {
    title: "Academic Calendar",
    subtitle: "Track semesters, exams, and university holiday cycles.",
  },
  "/gpa": {
    title: "GPA Predictor & Optimizer",
    subtitle: "Secured grade credit weighting and discrete target solver.",
  },
  "/planner": {
    title: "Smart Study Planner",
    subtitle: "Personalized syllabus day-by-day countdown compiler.",
  },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const token = localStorage.getItem("csjmu_token");
    if (!token) {
      router.push("/");
    }
  }, [router]);

  const currentRoute = routeConfig[pathname] || {
    title: "Student Portal",
    subtitle: "CSJMU Academic Dashboard",
  };

  const handleLogout = () => {
    localStorage.removeItem("csjmu_token");
    localStorage.removeItem("csjmu_roll_number");
    localStorage.removeItem("csjmu_profile");
    
    // Clear cookies client-side
    document.cookie = "csjmu_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-[#0b1326] text-on-surface">
      {/* Sidebar (Desktop only) */}
      <Sidebar />

      {/* Main Container */}
      <div className="flex-1 md:ml-64 flex flex-col min-h-screen relative pb-20 md:pb-0">
        
        {/* Top Header Bar */}
        <header className="fixed top-0 right-0 left-0 md:left-64 h-20 z-30 bg-surface/10 backdrop-blur-xl border-b border-white/10 shadow-xl flex items-center justify-between px-margin-mobile md:px-margin-desktop select-none">
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-white tracking-tight">
                {currentRoute.title}
              </h2>
              <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 glass-surface rounded-full">
                <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                <span className="text-[9px] font-medium text-on-surface-variant uppercase tracking-widest">Online</span>
              </div>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5 hidden md:block">
              {currentRoute.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/notifications"
              className="text-primary hover:bg-white/5 p-2 rounded-full transition-all scale-95 active:scale-90 flex items-center justify-center"
            >
              <Bell size={20} />
            </Link>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="text-primary hover:bg-white/5 p-2 rounded-full transition-all scale-95 active:scale-90 flex items-center justify-center"
            >
              <LogOut size={20} />
            </button>
          </div>
        </header>

        {/* Scrollable Page Body */}
        <main className="flex-grow pt-24 px-margin-mobile md:px-margin-desktop min-h-screen flex flex-col">
          {children}
        </main>
      </div>

      {/* Mobile Navigation (Bottom bar) */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full z-40 flex justify-around items-center py-3 px-4 bg-[#0e172a]/90 backdrop-blur-2xl border-t border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.3)] select-none">
        <Link
          href="/chat"
          className={`flex flex-col items-center transition-all duration-300 gap-0.5 ${
            pathname === "/chat" ? "text-primary font-bold scale-105" : "text-on-surface-variant"
          }`}
        >
          <MessageSquare size={18} />
          <span className="text-[9px]">Chat</span>
        </Link>
        <Link
          href="/attendance"
          className={`flex flex-col items-center transition-all duration-300 gap-0.5 ${
            pathname === "/attendance" ? "text-primary font-bold scale-105" : "text-on-surface-variant"
          }`}
        >
          <PieChart size={18} />
          <span className="text-[9px]">Attendance</span>
        </Link>
        <Link
          href="/gpa"
          className={`flex flex-col items-center transition-all duration-300 gap-0.5 ${
            pathname === "/gpa" ? "text-primary font-bold scale-105" : "text-on-surface-variant"
          }`}
        >
          <Calculator size={18} />
          <span className="text-[9px]">GPA</span>
        </Link>
        <Link
          href="/calendar"
          className={`flex flex-col items-center transition-all duration-300 gap-0.5 ${
            pathname === "/calendar" ? "text-primary font-bold scale-105" : "text-on-surface-variant"
          }`}
        >
          <Calendar size={18} />
          <span className="text-[9px]">Calendar</span>
        </Link>
        <button
          onClick={handleLogout}
          className="flex flex-col items-center text-on-surface-variant active:bg-white/10 transition-all duration-300 gap-0.5"
        >
          <LogOut size={18} />
          <span className="text-[9px]">Exit</span>
        </button>
      </nav>
    </div>
  );
}
