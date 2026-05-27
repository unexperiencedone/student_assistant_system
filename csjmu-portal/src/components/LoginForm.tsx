'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  User, 
  Badge, 
  BookOpen, 
  Calendar, 
  ShieldCheck, 
  ArrowRight, 
  Mail, 
  Lock, 
  KeyRound
} from "lucide-react";
import { supabase } from "@/lib/supabase-client";

export default function LoginForm() {
  const router = useRouter();
  
  // States
  const [isRegister, setIsRegister] = useState(false);
  const [useOtp, setUseOtp] = useState(false); // Toggle between OTP and Password login
  const [otpSent, setOtpSent] = useState(false);
  
  // Registration and Login Fields
  const [rollNumber, setRollNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [name, setName] = useState("");
  const [programme, setProgramme] = useState("BCA");
  const [semester, setSemester] = useState(4);
  const [researchConsent, setResearchConsent] = useState(true);
  
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Trigger Google SSO Login
  async function handleGoogleLogin() {
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/chat`,
          queryParams: {
            hd: 'csjmu.ac.in' // Direct to G-Suite domain
          }
        }
      });
      if (error) setError(error.message);
    } catch (err) {
      console.error(err);
      setError("OAuth initialization failed.");
    }
  }

  // Handle Send OTP for Passwordless Roll Number Login
  async function handleSendOtp() {
    if (!rollNumber.trim()) {
      setError("Please enter your roll number.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roll_number: rollNumber.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send OTP.");
      } else {
        setEmail(data.email); // Store retrieved email for verification
        setOtpSent(true);
      }
    } catch (err) {
      setError("Failed to contact auth server.");
    } finally {
      setLoading(false);
    }
  }

  // Handle Verify OTP
  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!otpCode.trim()) {
      setError("Please enter the OTP verification code.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { data, error: otpErr } = await supabase.auth.verifyOtp({
        email,
        token: otpCode.trim(),
        type: 'email'
      });

      if (otpErr) {
        setError(otpErr.message);
        setLoading(false);
        return;
      }

      if (data?.session) {
        // Save Supabase access token in cookie and local storage
        const token = data.session.access_token;
        localStorage.setItem("csjmu_token", token);
        document.cookie = `csjmu_token=${token}; path=/; max-age=604800; SameSite=Lax`;
        
        // Fetch public profile and save
        await fetchProfileAndRedirect(token);
      } else {
        setError("OTP verification failed.");
        setLoading(false);
      }
    } catch (err) {
      setError("OTP verification error.");
      setLoading(false);
    }
  }

  // Fetch Public Profile and redirect to chat
  async function fetchProfileAndRedirect(token: string) {
    try {
      const res = await fetch("/api/auth/profile", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.profile) {
        localStorage.setItem("csjmu_roll_number", data.profile.roll_number);
        localStorage.setItem("csjmu_profile", JSON.stringify(data.profile));
        router.push("/chat");
      } else {
        setError("Failed to fetch student profile after authentication.");
        setLoading(false);
      }
    } catch (err) {
      setError("Failed to load profile.");
      setLoading(false);
    }
  }

  // Main Submit handler (Registration or Standard Email Login)
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password.trim()) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        if (!rollNumber.trim() || !name.trim()) {
          setError("Name and Roll Number are required for onboarding.");
          setLoading(false);
          return;
        }

        // 1. Sign up on Supabase Auth (trigger handles database profile insertion)
        const { data, error: signupErr } = await supabase.auth.signUp({
          email: email.trim(),
          password: password.trim(),
          options: {
            data: {
              roll_number: rollNumber.trim(),
              name: name.trim(),
              programme_code: programme,
              semester: Number(semester),
              research_consent: researchConsent
            }
          }
        });

        if (signupErr) {
          setError(signupErr.message);
          setLoading(false);
          return;
        }

        if (data?.session) {
          const token = data.session.access_token;
          localStorage.setItem("csjmu_token", token);
          document.cookie = `csjmu_token=${token}; path=/; max-age=604800; SameSite=Lax`;
          await fetchProfileAndRedirect(token);
        } else {
          // If email verification is active on Supabase
          setError("Verification email sent! Please confirm your email to sign in.");
          setLoading(false);
        }
      } else {
        // 2. Standard Email/Password Sign In
        const { data, error: loginErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: password.trim(),
        });

        if (loginErr) {
          setError(loginErr.message);
          setLoading(false);
          return;
        }

        if (data?.session) {
          const token = data.session.access_token;
          localStorage.setItem("csjmu_token", token);
          document.cookie = `csjmu_token=${token}; path=/; max-age=604800; SameSite=Lax`;
          await fetchProfileAndRedirect(token);
        }
      }
    } catch (err) {
      console.error(err);
      setError("Authentication request failed.");
      setLoading(false);
    }
  }

  // Render OTP Verification UI if sent
  if (otpSent) {
    return (
      <div className="space-y-6">
        <div className="space-y-2 text-center select-none">
          <h2 className="font-headline-xl text-headline-xl text-white">Enter OTP</h2>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Enter the 6-digit code sent to <strong className="text-white">{email}</strong>
          </p>
        </div>

        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1 select-none">
              One-Time Password
            </label>
            <div className="input-well rounded-2xl flex items-center px-4 py-3.5 group">
              <KeyRound className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
              <input
                type="text"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="e.g. 123456"
                className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface placeholder:text-on-surface-variant/50 text-sm font-semibold tracking-widest text-center"
                required
              />
            </div>
          </div>

          {error && <p className="text-xs text-rose-400 font-bold ml-1 animate-pulse">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full accent-gradient py-4 rounded-2xl font-headline-lg text-headline-lg text-white shadow-[0_10px_20px_rgba(124,58,237,0.3)] hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{loading ? "Verifying..." : "Verify & Sign In"}</span>
            <ArrowRight size={18} />
          </button>
        </form>

        <div className="text-center mt-4">
          <button 
            onClick={() => setOtpSent(false)} 
            className="text-xs text-primary font-bold hover:underline bg-transparent border-none cursor-pointer"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center select-none">
        <h2 className="font-headline-xl text-headline-xl text-white">
          {isRegister ? "Create Student Profile" : "Welcome Back"}
        </h2>
        <p className="font-body-md text-body-md text-on-surface-variant">
          {isRegister ? "Set up your workspace parameters" : "Access your personal student dashboard"}
        </p>
      </div>

      {/* Google SSO Login Button (Login mode only) */}
      {!isRegister && (
        <div className="space-y-3">
          <button
            onClick={handleGoogleLogin}
            className="w-full py-3.5 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-2xl flex items-center justify-center gap-2.5 transition-all text-sm font-semibold cursor-pointer active:scale-95 shadow-md"
          >
            <Mail size={18} className="text-rose-400" />
            <span>Sign In with G-Suite</span>
          </button>
          
          <div className="relative flex py-2 items-center select-none">
            <div className="flex-grow border-t border-white/5"></div>
            <span className="flex-shrink mx-4 text-[10px] text-slate-500 uppercase tracking-widest font-bold">Or Email System</span>
            <div className="flex-grow border-t border-white/5"></div>
          </div>
        </div>
      )}

      {/* RLS / OTP Toggle link (Sign In mode only) */}
      {!isRegister && (
        <div className="flex justify-end select-none">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setUseOtp(!useOtp);
            }}
            className="text-xs text-primary font-semibold hover:underline bg-transparent border-none cursor-pointer"
          >
            {useOtp ? "Use Email & Password" : "Use Passwordless Roll-Number OTP"}
          </button>
        </div>
      )}

      {/* OTP Passwordless Form */}
      {!isRegister && useOtp ? (
        <div className="space-y-4">
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1 select-none">
              Roll Number
            </label>
            <div className="input-well rounded-2xl flex items-center px-4 py-3.5 group">
              <Badge className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. CSJMU10405"
                className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface placeholder:text-on-surface-variant/50 text-sm"
              />
            </div>
          </div>

          {error && <p className="text-xs text-rose-400 font-bold ml-1 animate-pulse">{error}</p>}

          <button
            onClick={handleSendOtp}
            disabled={loading}
            className="w-full accent-gradient py-4 rounded-2xl font-headline-lg text-headline-lg text-white shadow-[0_10px_20px_rgba(124,58,237,0.3)] hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{loading ? "Requesting..." : "Send OTP"}</span>
            <ArrowRight size={18} />
          </button>
        </div>
      ) : (
        /* Standard Email/Password Form (or Registration) */
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Registration fields */}
          {isRegister && (
            <>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1">
                  Full Name
                </label>
                <div className="input-well rounded-2xl flex items-center px-4 py-3.5 group">
                  <User className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jasmin Student"
                    className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface placeholder:text-on-surface-variant/50 text-sm"
                    required={isRegister}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1">
                    Programme Code
                  </label>
                  <div className="input-well rounded-2xl flex items-center px-4 py-3 group">
                    <BookOpen className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
                    <select
                      value={programme}
                      onChange={(e) => setProgramme(e.target.value)}
                      className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface text-sm bg-slate-900 border-none"
                    >
                      <option value="BCA">BCA</option>
                      <option value="B.Tech CSE">B.Tech CSE</option>
                      <option value="B.Tech IT">B.Tech IT</option>
                      <option value="B.Tech MEE">B.Tech MEE</option>
                      <option value="MCA">MCA</option>
                      <option value="MBA">MBA</option>
                      <option value="B.Sc">B.Sc</option>
                      <option value="B.A">B.A</option>
                      <option value="B.Com">B.Com</option>
                      <option value="LLB">LLB</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1">
                    Semester
                  </label>
                  <div className="input-well rounded-2xl flex items-center px-4 py-3 group">
                    <Calendar className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={semester}
                      onChange={(e) => setSemester(Number(e.target.value))}
                      className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface text-sm"
                      required={isRegister}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1">
                  Roll Number
                </label>
                <div className="input-well rounded-2xl flex items-center px-4 py-3.5 group">
                  <Badge className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
                  <input
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g. CSJMU10405"
                    className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface placeholder:text-on-surface-variant/50 text-sm"
                    required={isRegister}
                  />
                </div>
              </div>
            </>
          )}

          {/* Email field */}
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1">
              Email Address
            </label>
            <div className="input-well rounded-2xl flex items-center px-4 py-3.5 group">
              <Mail className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@csjmu.ac.in"
                className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface placeholder:text-on-surface-variant/50 text-sm"
                required
              />
            </div>
          </div>

          {/* Password field */}
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5 ml-1">
              Password
            </label>
            <div className="input-well rounded-2xl flex items-center px-4 py-3.5 group">
              <Lock className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-transparent border-none focus:ring-0 outline-none w-full text-on-surface placeholder:text-on-surface-variant/50 text-sm"
                required
              />
            </div>
          </div>

          {/* Consent for Research (Registration only) */}
          {isRegister && (
            <div className="flex items-start gap-3 p-3 bg-white/5 border border-white/5 rounded-2xl select-none">
              <input
                id="consent"
                type="checkbox"
                checked={researchConsent}
                onChange={(e) => setResearchConsent(e.target.checked)}
                className="mt-1 w-5 h-5 rounded border-white/10 bg-white/5 text-primary-container focus:ring-primary transition-all cursor-pointer"
              />
              <div className="flex-1">
                <label htmlFor="consent" className="font-label-md text-xs text-on-surface font-bold flex items-center gap-1.5 cursor-pointer">
                  <ShieldCheck className="text-primary" size={14} /> Research Consent
                </label>
                <p className="text-[10px] text-on-surface-variant mt-1 leading-relaxed">
                  Opt-in to share anonymized learning interactions and query sentiments to assist local affective computing research.
                </p>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-rose-400 font-bold ml-1 animate-pulse">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full accent-gradient py-4 rounded-2xl font-headline-lg text-headline-lg text-white shadow-[0_10px_20px_rgba(124,58,237,0.3)] hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{loading ? "Processing..." : isRegister ? "Register & Onboard" : "Sign In"}</span>
            <ArrowRight size={18} />
          </button>
        </form>
      )}

      {/* Switch Mode Action Link */}
      <div className="mt-8 pt-6 border-t border-white/5 text-center select-none">
        <p className="font-body-md text-body-md text-on-surface-variant">
          {isRegister ? "Already registered?" : "First time here?"}{" "}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsRegister(!isRegister);
              setOtpSent(false);
            }}
            className="text-primary font-bold hover:underline bg-transparent border-none cursor-pointer"
          >
            {isRegister ? "Sign In Instead" : "Create Account"}
          </button>
        </p>
      </div>
    </div>
  );
}
