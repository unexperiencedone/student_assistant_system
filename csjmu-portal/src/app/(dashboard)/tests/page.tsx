'use client';

import { useState } from "react";
import { Sparkles, Award } from "lucide-react";

type Question = {
  question: string;
  options: string[];
  answer: string;
};

export default function TestsPage() {
  const [subject, setSubject] = useState("Operating Systems");
  const [topic, setTopic] = useState("Process Management");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [generating, setGenerating] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizResult, setQuizResult] = useState<{ score: number; max_score: number; percentage: number } | null>(null);

  const startTest = async () => {
    setGenerating(true);
    setQuizFinished(false);
    setSelectedAnswers({});
    setCurrentIdx(0);
    setQuizResult(null);

    try {
      const res = await fetch("/api/mock-test/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, topic }),
      });
      const data = await res.json();
      if (res.ok) {
        setQuestions(data.questions || []);
      } else {
        alert(data.error || "Failed to generate questions.");
      }
    } catch (err) {
      console.error(err);
      alert("Error contacting the question generator.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectOption = (option: string) => {
    setSelectedAnswers((prev) => ({ ...prev, [currentIdx]: option }));
  };

  const nextQuestion = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  const prevQuestion = () => {
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  const submitTest = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/mock-test/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questions,
          answers: selectedAnswers,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setQuizResult(data);
        setQuizFinished(true);
      } else {
        alert(data.error || "Submission failed.");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to submit exam results.");
    } finally {
      setGenerating(false);
    }
  };

  const resetQuiz = () => {
    setQuestions([]);
    setQuizFinished(false);
    setQuizResult(null);
  };

  return (
    <div className="space-y-6 pt-4 pb-12">
      {/* Quiz Preparation Screen */}
      {questions.length === 0 && !generating && (
        <div className="glass-card rounded-[2rem] p-6 max-w-2xl border border-white/5 bg-slate-950/60">
          <h2 className="text-xl font-bold text-white mb-4">Set Up Practice Quiz</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
              >
                <option value="Operating Systems">Operating Systems</option>
                <option value="Database Management Systems">Database Management Systems</option>
                <option value="Computer Networks">Computer Networks</option>
                <option value="Python Programming">Python Programming</option>
                <option value="Web Technologies">Web Technologies</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Topic or Keyword</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Memory Management, Normalization, TCP/IP"
                className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
              />
            </div>

            <button
              onClick={startTest}
              className="w-full accent-gradient py-4 rounded-xl text-white font-bold hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-2 shadow-lg"
            >
              <Sparkles size={16} />
              <span>Generate AI Quiz</span>
            </button>
          </div>
        </div>
      )}

      {/* Quiz Loading/Generating State */}
      {generating && (
        <div className="glass-card rounded-[2rem] p-8 max-w-md mx-auto text-center border border-white/5 animate-pulse">
          <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin mx-auto mb-4" />
          <h3 className="text-lg font-bold text-white mb-2">Consulting Academic Data</h3>
          <p className="text-sm text-on-surface-variant">Extracting syllabus chunks and structuring exam queries...</p>
        </div>
      )}

      {/* Test Taking Screen */}
      {questions.length > 0 && !quizFinished && !generating && (
        <div className="glass-card rounded-[2rem] p-6 max-w-3xl border border-white/5 bg-slate-950/60">
          {/* Question Index Progress */}
          <div className="flex justify-between items-center text-xs text-on-surface-variant font-bold mb-6 select-none">
            <span>Subject: {subject}</span>
            <span>Question {currentIdx + 1} of {questions.length}</span>
          </div>

          {/* Question Title */}
          <h2 className="text-lg font-bold text-white mb-6 leading-relaxed">
            {questions[currentIdx].question}
          </h2>

          {/* Option list */}
          <div className="space-y-3 mb-8">
            {questions[currentIdx].options.map((option, idx) => {
              const selected = selectedAnswers[currentIdx] === option;
              return (
                <div
                  key={idx}
                  onClick={() => handleSelectOption(option)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                    selected
                      ? "bg-primary-container/20 border-primary text-white"
                      : "bg-white/5 border-white/10 hover:bg-white/10 text-slate-300"
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                    selected ? "border-primary" : "border-white/30"
                  }`}>
                    {selected && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </div>
                  <span className="text-sm font-medium">{option}</span>
                </div>
              );
            })}
          </div>

          {/* Navigation Controls */}
          <div className="flex justify-between items-center select-none">
            <button
              onClick={prevQuestion}
              disabled={currentIdx === 0}
              className="px-4 py-2 border border-white/10 hover:bg-white/5 text-sm font-semibold rounded-xl text-on-surface-variant disabled:opacity-40"
            >
              Back
            </button>
            
            {currentIdx < questions.length - 1 ? (
              <button
                onClick={nextQuestion}
                disabled={!selectedAnswers[currentIdx]}
                className="px-5 py-2.5 bg-white/10 hover:bg-white/15 text-sm font-semibold rounded-xl text-white disabled:opacity-40"
              >
                Next Question
              </button>
            ) : (
              <button
                onClick={submitTest}
                disabled={Object.keys(selectedAnswers).length < questions.length}
                className="px-5 py-2.5 accent-gradient text-sm font-bold rounded-xl text-white disabled:opacity-40 shadow-md"
              >
                Finish Exam
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quiz Results Screen */}
      {quizFinished && quizResult && (
        <div className="space-y-6">
          <div className="glass-card rounded-[2rem] p-6 max-w-2xl border border-white/5 bg-slate-950/60">
            <div className="text-center mb-8">
              <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-primary to-tertiary flex items-center justify-center mx-auto mb-4 text-on-primary accent-glow">
                <Award size={28} />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Practice Exam Completed!</h2>
              <p className="text-sm text-on-surface-variant">Here are your score analytics</p>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center mb-8 select-none">
              <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                <p className="text-xs text-on-surface-variant font-bold mb-1">Score</p>
                <p className="text-xl font-bold text-white">{quizResult.score} / {quizResult.max_score}</p>
              </div>
              <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                <p className="text-xs text-on-surface-variant font-bold mb-1">Percentage</p>
                <p className={`text-xl font-bold ${quizResult.percentage >= 75 ? "text-green-400" : "text-amber-400"}`}>
                  {quizResult.percentage}%
                </p>
              </div>
              <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                <p className="text-xs text-on-surface-variant font-bold mb-1">Status</p>
                <p className={`text-xl font-bold ${quizResult.percentage >= 75 ? "text-green-400" : "text-error"}`}>
                  {quizResult.percentage >= 75 ? "Pass" : "Fail"}
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={resetQuiz}
                className="flex-1 py-3 border border-white/10 hover:bg-white/5 font-semibold rounded-xl text-sm text-white"
              >
                Back to dashboard
              </button>
              <button
                onClick={startTest}
                className="flex-1 accent-gradient py-3 font-semibold rounded-xl text-sm text-white hover:brightness-110 shadow-md"
              >
                Retake Exam
              </button>
            </div>
          </div>

          {/* Explanation Reviews */}
          <div className="space-y-4 max-w-3xl">
            <h3 className="text-lg font-bold text-white">Review Explanations</h3>
            <div className="space-y-4">
              {questions.map((q, idx) => {
                const userAns = selectedAnswers[idx];
                const isCorrect = userAns === q.answer;
                return (
                  <div key={idx} className="glass-card rounded-2xl p-5 border border-white/5 space-y-3">
                    <h4 className="text-sm font-bold text-white leading-relaxed">
                      {idx + 1}. {q.question}
                    </h4>
                    <div className="grid gap-2 sm:grid-cols-2 text-xs">
                      <div className={`p-3 rounded-lg border ${isCorrect ? "bg-green-500/10 border-green-500/30 text-green-300" : "bg-error/10 border-error/30 text-error"}`}>
                        <strong>Your response:</strong> {userAns || "[No Answer Selected]"}
                      </div>
                      {!isCorrect && (
                        <div className="p-3 bg-green-500/10 border border-green-500/30 text-green-300 rounded-lg">
                          <strong>Correct response:</strong> {q.answer}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
