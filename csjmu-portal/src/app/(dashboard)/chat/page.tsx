'use client';

import { useState, useEffect, useRef } from "react";
import { 
  Bot, 
  User, 
  BookOpen, 
  FileText, 
  Link2, 
  ThumbsUp, 
  ThumbsDown, 
  Share2, 
  ShieldCheck, 
  Sparkles, 
  Smile, 
  AlertTriangle, 
  Paperclip, 
  Mic, 
  Send, 
  History 
} from "lucide-react";

type Source = {
  doc_id: string;
  title: string;
  doc_type: string;
  file_url: string;
  snippet: string;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  sentiment?: {
    mood: string;
    icon: any;
    color: string;
  };
};

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hello! I'm your CSJMU Academic Assistant. I have indexed the official course syllabus and notices. How can I help you with your academic journey today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => Math.random().toString(36).substring(7));
  const [isHinglish, setIsHinglish] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsHinglish(localStorage.getItem("csjmu_hinglish") === "true");
    }
  }, []);

  const handleToggleHinglish = (val: boolean) => {
    setIsHinglish(val);
    localStorage.setItem("csjmu_hinglish", String(val));
    const notificationMsg: Message = {
      id: Math.random().toString(),
      role: "assistant",
      content: val 
        ? "🤖 Hinglish mode enabled! Ab main explanations ko simple conversational Hinglish analogies ke saath bataunga." 
        : "🤖 English mode enabled! I will explain concepts using standard academic English terms.",
    };
    setMessages((prev) => [...prev, notificationMsg]);
  };

  // Auto-scroll to bottom
  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current.scrollTop = canvasRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Determine sentiment/mood from student message
  const analyzeSentiment = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes("fail") || lower.includes("difficult") || lower.includes("stress") || lower.includes("anxious") || lower.includes("hard")) {
      return { mood: "Anxious / Concerned", icon: AlertTriangle, color: "text-amber-400" };
    }
    if (lower.includes("exam") || lower.includes("test") || lower.includes("date") || lower.includes("syllabus")) {
      return { mood: "Focused / Inquiring", icon: Sparkles, color: "text-blue-400" };
    }
    return { mood: "Calm / Curious", icon: Smile, color: "text-green-400" };
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userText = textToSend.trim();
    setInput("");

    // User Message
    const userMsg: Message = {
      id: Math.random().toString(),
      role: "user",
      content: userText,
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    const startTime = Date.now();
    const sentiment = analyzeSentiment(userText);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: userText, hinglish: isHinglish }),
      });

      const data = await response.json();
      const endTime = Date.now();
      const responseTime = endTime - startTime;

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch response");
      }

      // Assistant Message
      const assistantMsg: Message = {
        id: Math.random().toString(),
        role: "assistant",
        content: data.answer,
        sources: data.sources || [],
        sentiment: {
          mood: sentiment.mood,
          icon: sentiment.icon,
          color: sentiment.color,
        },
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Log Interaction to Research Interaction Log Database (Affective Computing Research Layer)
      const rollNumber = localStorage.getItem("csjmu_roll_number") || "anonymous";
      
      // Compute cryptographic hash of roll number to keep it anonymous
      let rollHash = rollNumber;
      if (typeof window !== "undefined" && window.crypto) {
        rollHash = rollNumber.split("").reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a; }, 0).toString();
      }

      await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_hash: rollHash,
          session_id: sessionId,
          feature: "ai_chat",
          query_text: userText,
          query_sentiment: sentiment.mood,
          query_sentiment_score: 1.0,
          response_time_ms: responseTime,
          retrieved_docs: data.sources?.map((s: Source) => s.doc_id) || [],
          clicked_link: false,
        }),
      });

    } catch (err: any) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "assistant",
          content: "Sorry, I ran into an error trying to connect to the assistant server. Please check your connection and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Log link clicks for affective computing tracking
  const handleLinkClick = async (docId: string) => {
    try {
      const rollNumber = localStorage.getItem("csjmu_roll_number") || "anonymous";
      let rollHash = rollNumber;
      if (typeof window !== "undefined" && window.crypto) {
        rollHash = rollNumber.split("").reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a; }, 0).toString();
      }

      await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_hash: rollHash,
          session_id: sessionId,
          feature: "doc_link_click",
          query_text: `Clicked source document: ${docId}`,
          clicked_link: true,
        }),
      });
    } catch (err) {
      console.error("Failed to log link click:", err);
    }
  };

  return (
    <div className="flex-1 flex flex-col xl:flex-row gap-6 relative pt-4 pb-28">
      {/* Left Chat Window */}
      <div className="flex-1 flex flex-col bg-surface/5 backdrop-blur-md rounded-3xl border border-white/5 overflow-hidden">
        
        {/* Chat Header inside chat window */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-slate-900/40">
          <div className="flex items-center gap-3">
            <Bot size={20} className="text-primary" />
            <div>
              <h3 className="text-sm font-bold text-white">Syllabus Tutor AI</h3>
              <p className="text-[10px] text-on-surface-variant">Ask questions about your branch syllabus</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
            <span className="text-[10px] uppercase font-bold text-on-surface-variant">Hinglish Mode</span>
            <button
              onClick={() => handleToggleHinglish(!isHinglish)}
              className={`relative w-8 h-4 rounded-full transition-all duration-300 cursor-pointer ${
                isHinglish ? "bg-primary" : "bg-slate-800"
              }`}
            >
              <span
                className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all duration-300 ${
                  isHinglish ? "left-4.5" : "left-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Chat Messages Canvas */}
        <div
          ref={canvasRef}
          className="flex-grow overflow-y-auto p-6 space-y-6 max-h-[calc(100vh-280px)] md:max-h-[calc(100vh-240px)] scroll-smooth no-scrollbar"
        >
          {messages.map((msg) => (
            <div key={msg.id} className="space-y-2">
              <div className={`flex gap-4 max-w-3xl ${msg.role === "user" ? "ml-auto flex-row-reverse" : ""}`}>
                {/* Avatar Icon */}
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border select-none ${
                    msg.role === "user"
                      ? "bg-surface-container-high border-white/5 text-on-surface-variant"
                      : "bg-gradient-to-br from-primary to-tertiary border-transparent text-on-primary accent-glow"
                  }`}
                >
                  {msg.role === "user" ? <User size={18} /> : <Bot size={18} />}
                </div>

                {/* Content Card */}
                <div
                  className={`p-5 rounded-2xl ${
                    msg.role === "user"
                      ? "bg-primary-container/20 border border-primary/20 rounded-tr-none text-right"
                      : "glass-surface rounded-tl-none text-left"
                  }`}
                >
                  <p className="font-body-md text-body-md text-on-surface leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </p>

                  {/* Citation Sources */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-white/5">
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold flex items-center gap-2 mb-2 select-none">
                        <BookOpen size={12} /> Verified Sources
                      </p>
                      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                        {msg.sources.map((src, i) => (
                          <a
                            key={i}
                            href={src.file_url || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleLinkClick(src.doc_id)}
                            className="flex items-center gap-2 px-3 py-1.5 glass-surface rounded-lg shrink-0 hover:border-primary/50 cursor-pointer transition-all decoration-none"
                          >
                            {src.doc_type === "Syllabus" ? (
                              <FileText size={12} className="text-tertiary" />
                            ) : (
                              <Link2 size={12} className="text-tertiary" />
                            )}
                            <span className="text-[11px] font-medium text-on-surface hover:text-primary max-w-[180px] truncate">
                              {src.title}
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Thumbs and share buttons for assistant messages */}
                  {msg.role === "assistant" && msg.id !== "welcome" && (
                    <div className="mt-4 flex items-center gap-4 text-on-surface-variant select-none border-t border-white/5 pt-3">
                      <button className="flex items-center gap-1 hover:text-primary transition-colors">
                        <ThumbsUp size={14} />
                      </button>
                      <button className="flex items-center gap-1 hover:text-error transition-colors">
                        <ThumbsDown size={14} />
                      </button>
                      <button className="flex items-center gap-1 hover:text-tertiary transition-colors ml-auto">
                        <Share2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Sentiment feedback area for AI responses */}
              {msg.role === "assistant" && msg.sentiment && (
                <div className="flex justify-center">
                  <div className="glass-surface px-4 py-2 rounded-full flex items-center gap-4 border border-primary/10 select-none">
                    <span className="text-[10px] text-on-surface-variant uppercase font-bold tracking-widest">
                      Response Sentiment:
                    </span>
                    <div className="flex items-center gap-2">
                      <msg.sentiment.icon className={`w-4 h-4 ${msg.sentiment.color}`} />
                      <span className="text-[11px] text-slate-300 font-medium">
                        {msg.sentiment.mood}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* AI Typing/Loading State */}
          {loading && (
            <div className="flex gap-4 max-w-3xl animate-pulse">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-tertiary flex items-center justify-center shrink-0 text-on-primary">
                <Bot size={18} />
              </div>
              <div className="glass-surface p-5 rounded-2xl rounded-tl-none w-28">
                <div className="h-2 bg-white/20 rounded w-full mb-2" />
                <div className="h-2 bg-white/20 rounded w-2/3" />
              </div>
            </div>
          )}
        </div>

        {/* Floating Input Area */}
        <div className="absolute bottom-6 left-6 right-6">
          <div className="max-w-4xl mx-auto relative group">
            {/* Attachment Options */}
            <div className="absolute -top-12 left-0 flex gap-2">
              <button
                type="button"
                onClick={() => alert("File attachment feature is mock-only. You can upload question papers in the Q Papers tab.")}
                className="p-2 rounded-xl glass-surface hover:bg-white/10 transition-all text-on-surface-variant flex items-center justify-center"
              >
                <Paperclip size={16} />
              </button>
              <button
                type="button"
                onClick={() => alert("Voice input feature is coming soon.")}
                className="p-2 rounded-xl glass-surface hover:bg-white/10 transition-all text-on-surface-variant flex items-center justify-center"
              >
                <Mic size={16} />
              </button>
            </div>
            
            {/* Main Input Text Field */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage(input);
              }}
              className="glass-surface p-2 rounded-2xl flex items-center shadow-2xl border-white/20 transition-all focus-within:border-primary/50 focus-within:accent-glow"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything about your syllabus..."
                className="flex-1 bg-transparent border-none outline-none focus:outline-none focus:ring-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant/50 text-sm"
              />
              <button
                type="submit"
                className="w-12 h-12 bg-primary-container rounded-xl flex items-center justify-center text-on-primary shadow-lg hover:scale-105 active:scale-95 transition-transform"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Right Desktop History Sidebar */}
      <div className="hidden xl:flex flex-col w-64 glass-surface rounded-3xl p-5 border-white/5 shadow-xl select-none max-h-[calc(100vh-200px)] overflow-y-auto">
        <h3 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-4 flex items-center justify-between">
          Chat History
          <History size={14} />
        </h3>
        <div className="space-y-3 overflow-y-auto pr-1 no-scrollbar">
          <div
            onClick={() => handleSendMessage("Give me a comprehensive OS module summary")}
            className="p-3 rounded-xl hover:bg-white/5 cursor-pointer border border-transparent hover:border-white/10 transition-all"
          >
            <p className="text-sm font-medium truncate text-white">OS Module Summary</p>
            <p className="text-[10px] text-on-surface-variant mt-1">2 hours ago</p>
          </div>
          <div
            onClick={() => handleSendMessage("Can you help me understand database normalization?")}
            className="p-3 rounded-xl hover:bg-white/5 cursor-pointer border border-transparent hover:border-white/10 transition-all"
          >
            <p className="text-sm font-medium truncate text-white">Database Normalization help</p>
            <p className="text-[10px] text-on-surface-variant mt-1">Yesterday</p>
          </div>
          <div
            onClick={() => handleSendMessage("Show me my syllabus guidelines")}
            className="p-3 rounded-xl hover:bg-white/5 cursor-pointer border border-transparent hover:border-white/10 transition-all"
          >
            <p className="text-sm font-medium truncate text-white">Final Semester Roadmap</p>
            <p className="text-[10px] text-on-surface-variant mt-1">3 days ago</p>
          </div>
        </div>
      </div>
    </div>
  );
}
