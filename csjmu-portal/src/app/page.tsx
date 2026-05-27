import { CheckCircle, HelpCircle, School } from "lucide-react";
import LoginForm from "@/components/LoginForm";

export default function Home() {
  return (
    <main className="min-h-screen overflow-x-hidden px-6 py-8 md:px-10 lg:px-16">
      <div className="mesh-gradient" />

      <header className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between border-b border-white/10 bg-slate-950/40 px-6 py-4 backdrop-blur-xl shadow-xl shadow-slate-950/20 md:px-10">
        <div className="flex items-center gap-3">
          <School className="text-primary" size={32} />
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary to-tertiary font-bold text-xl md:text-2xl">
            CSJMU Assistant
          </span>
        </div>
        <nav className="hidden items-center gap-6 md:flex">
          <a className="font-medium text-sm text-on-surface-variant transition hover:text-on-surface" href="#">Support</a>
          <a className="font-medium text-sm text-on-surface-variant transition hover:text-on-surface" href="#">University Portal</a>
        </nav>
        <button className="hidden h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-on-surface-variant transition hover:bg-white/10 md:flex">
          <HelpCircle size={20} />
        </button>
      </header>

      <main className="relative mx-auto flex min-h-[calc(100vh-96px)] max-w-full w-full flex-col gap-12 pt-24 lg:flex-row lg:items-center lg:justify-between">
        <section className="relative z-10 flex-1 text-center md:text-left">
          <div className="relative mx-auto mb-10 flex w-full max-w-[520px] items-center justify-center md:justify-start">
            <div className="absolute inset-0 rounded-full bg-primary/20 blur-[100px] opacity-50" />
            <div className="orb-animation relative z-10 flex h-64 w-64 items-center justify-center overflow-hidden rounded-full border border-white/20 shadow-[0_0_80px_rgba(210,187,255,0.4)] md:h-80 md:w-80">
              <div className="h-full w-full bg-[radial-gradient(circle_at_center,_rgba(124,58,237,0.45),_transparent_55%)]" />
            </div>
            <div className="absolute top-10 right-10 h-4 w-4 rounded-full bg-tertiary blur-sm opacity-60 animate-pulse" />
            <div className="absolute bottom-20 left-0 h-6 w-6 rounded-full bg-primary blur-sm opacity-40 animate-bounce" style={{ animationDuration: "4s" }} />
          </div>

          <h1 className="font-display-lg text-display-lg leading-tight text-white md:text-[4rem]">
            Your Academic <span className="text-primary">Superpowers.</span>
          </h1>
          <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
            Harness the power of AI to track attendance, prepare for exams, and manage your CSJMU academic journey with ease.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4 md:justify-start">
            {[
              "Smart Chatbot",
              "Automated Logs",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-on-surface transition backdrop-blur-md">
                <CheckCircle className="text-tertiary" size={16} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="relative z-10 w-full max-w-xl">
          <div className="glass-card relative overflow-hidden rounded-4xl border border-white/10 p-8 shadow-2xl shadow-slate-950/30 md:p-10">
            <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-transparent via-white/30 to-transparent" />
            <LoginForm />
          </div>
        </section>
      </main>

      <footer className="relative z-10 mt-8 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-xs text-on-surface-variant/60 select-none pb-4">
        <div className="flex gap-6">
          <a className="hover:text-on-surface transition" href="#">Privacy Policy</a>
          <a className="hover:text-on-surface transition" href="#">Terms of Service</a>
        </div>
        <span className="hidden sm:inline text-white/10">|</span>
        <span>© 2024 CSJMU Assistant</span>
      </footer>

      <div className="absolute left-0 top-[25%] h-96 w-96 -translate-x-1/2 rounded-full bg-primary/10 blur-[120px] pointer-events-none" />
      <div className="absolute right-0 bottom-[25%] h-96 w-96 translate-x-1/2 rounded-full bg-tertiary/10 blur-[120px] pointer-events-none" />
    </main>
  );
}
