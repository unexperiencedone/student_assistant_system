'use client';

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  Bot, 
  Bell, 
  Award, 
  FileText, 
  PieChart, 
  Calendar,
  Calculator,
  CalendarRange
} from "lucide-react";

const navItems = [
  { href: "/chat", label: "AI Chat", Icon: Bot },
  { href: "/notifications", label: "Notifications", Icon: Bell },
  { href: "/tests", label: "Mock Tests", Icon: Award },
  { href: "/qpapers", label: "Q Papers", Icon: FileText },
  { href: "/attendance", label: "Attendance", Icon: PieChart },
  { href: "/calendar", label: "Academic Calendar", Icon: Calendar },
  { href: "/gpa", label: "GPA Predictor", Icon: Calculator },
  { href: "/planner", label: "Study Planner", Icon: CalendarRange },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<{ name: string; programme_code: string } | null>(null);

  useEffect(() => {
    let token = null;
    if (typeof window !== "undefined") {
      token = localStorage.getItem("csjmu_token");
    }
    const rawProfile = localStorage.getItem("csjmu_profile");
    
    if (!token) {
      router.push("/");
      return;
    }
    
    if (rawProfile) {
      try {
        setProfile(JSON.parse(rawProfile));
      } catch (err) {
        console.error("Failed to parse profile:", err);
      }
    }
  }, [router]);

  return (
    <aside className="hidden md:flex flex-col fixed left-0 top-0 h-full z-40 w-64 bg-surface-container/30 backdrop-blur-2xl border-r border-white/10 shadow-2xl transition-all">
      <div className="p-6">
        <Link href="/chat">
          <h1 className="font-headline-xl text-headline-xl font-black text-primary hover:opacity-85 transition-opacity select-none">
            CSJMU
          </h1>
        </Link>
      </div>
      <nav className="flex-1 px-4 space-y-2">
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.Icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-4 py-3 flex items-center gap-3 transition-all rounded-xl group translate-x-1 active:translate-x-0 ${
                active
                  ? "bg-primary-container/20 text-primary border-l-4 border-primary rounded-r-xl"
                  : "text-on-surface-variant hover:bg-white/5 hover:text-on-surface"
              }`}
            >
              <Icon size={18} className={active ? "text-primary" : "text-on-surface-variant group-hover:text-on-surface"} />
              <span className="font-label-md text-label-md select-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-4 mt-auto">
        <div className="glass-surface rounded-2xl p-4 flex items-center gap-3">
          <img
            alt="Profile"
            className="w-10 h-10 rounded-full object-cover border border-primary/30"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuB56q08CWqZPzNn1ZKC1CXTifX679GjtSBHmx8-tXaAyy8Z9sRwgdOleELIE6zqhHY4xSsnjTALASi-BKJ_u5BYsFeXDaOoBsv44XhlubwAaUpORKrWps4e422YOf2EPGKwGNB7O6trh1JvBqONItSXazFuu9AoitZvhFx1LQOTZUuCbDGKiFN-MT2PhZwIp8kicTBxLqXJXhilqUTWnFc3wc_NXsDdjwbQQOJG3Sx_iLpxHDaoB951dMYHxfOdtuONGYn46TTHcKc5"
          />
          <div className="overflow-hidden">
            <p className="font-label-md text-label-md font-bold text-on-surface truncate">
              {profile?.name || "Loading..."}
            </p>
            <p className="text-[10px] text-on-surface-variant uppercase tracking-wider truncate">
              {profile?.programme_code || "CSJMU PORTAL"}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
