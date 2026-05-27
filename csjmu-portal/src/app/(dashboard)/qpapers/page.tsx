'use client';

import { useState, useEffect } from "react";
import { 
  Search, 
  Upload, 
  Download, 
  ShieldCheck, 
  Clock 
} from "lucide-react";

type Paper = {
  id: string;
  programme_code: string;
  year: number;
  semester: number;
  subject_name: string;
  exam_year: number;
  file_url: string;
  uploaded_by: string;
  verified: boolean;
};

export default function QPapersPage() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Upload Form states
  const [programmeCode, setProgrammeCode] = useState("BCA");
  const [year, setYear] = useState(2);
  const [semester, setSemester] = useState(4);
  const [subjectName, setSubjectName] = useState("");
  const [examYear, setExamYear] = useState(new Date().getFullYear());
  const [fileUrl, setFileUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchPapers();
  }, []);

  const fetchPapers = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/qpapers");
      const data = await res.json();
      if (res.ok) {
        setPapers(data.papers || []);
      }
    } catch (err) {
      console.error("Failed to fetch papers:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadPaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim() || !fileUrl.trim()) {
      alert("Subject name and file URL are required.");
      return;
    }

    setSubmitting(true);
    try {
      const rollNumber = localStorage.getItem("csjmu_roll_number") || "student";
      const res = await fetch("/api/qpapers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programme_code: programmeCode,
          year,
          semester,
          subject_name: subjectName.trim(),
          exam_year: examYear,
          file_url: fileUrl.trim(),
          uploaded_by: rollNumber,
        }),
      });

      if (res.ok) {
        await fetchPapers();
        setShowUploadModal(false);
        setSubjectName("");
        setFileUrl("");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to upload question paper.");
      }
    } catch (err) {
      console.error(err);
      alert("Error submitting question paper.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPapers = papers.filter((paper) => {
    const term = search.toLowerCase();
    return (
      paper.subject_name.toLowerCase().includes(term) ||
      paper.programme_code.toLowerCase().includes(term) ||
      paper.exam_year.toString().includes(term)
    );
  });

  const verifiedPapers = papers.filter((p) => p.verified).length;
  const pendingPapers = papers.length - verifiedPapers;

  return (
    <div className="space-y-6 pt-4 pb-12">
      {/* Stats Cards & Search Bar */}
      <div className="grid gap-6 xl:grid-cols-3">
        {/* Left/Middle Column: Library List */}
        <div className="xl:col-span-2 space-y-4">
          {/* Search bar input well */}
          <div className="input-well rounded-2xl flex items-center px-4 py-3 group">
            <Search className="text-on-surface-variant mr-3 group-focus-within:text-primary transition-colors" size={18} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by subject, code, or exam year..."
              className="bg-transparent border-none focus:ring-0 outline-none w-full text-white placeholder:text-on-surface-variant/50 text-sm"
            />
          </div>

          <div className="flex justify-between items-center select-none">
            <h3 className="text-lg font-bold text-white">Question Papers Catalog</h3>
            <button
              onClick={() => setShowUploadModal(true)}
              className="accent-gradient px-4 py-2 rounded-xl text-xs font-semibold text-white hover:brightness-110 active:scale-95 transition-all flex items-center gap-1.5 shadow-lg"
            >
              <Upload size={14} />
              <span>Upload paper</span>
            </button>
          </div>

          {loading ? (
            <div className="glass-card rounded-[2rem] p-8 text-center border border-white/5 animate-pulse">
              <p className="text-sm text-on-surface-variant">Accessing library archives...</p>
            </div>
          ) : filteredPapers.length === 0 ? (
            <div className="glass-card rounded-[2rem] p-8 text-center text-on-surface-variant border border-white/5">
              No matching question papers found in the database.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredPapers.map((paper) => (
                <div key={paper.id} className="glass-card rounded-2xl p-5 border border-white/5 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <span className="text-[10px] bg-primary/20 text-primary px-2.5 py-0.5 rounded-full border border-primary/20 font-bold uppercase tracking-wider">
                        {paper.programme_code} · Sem {paper.semester}
                      </span>
                      {paper.verified ? (
                        <span className="text-[10px] text-green-400 font-bold flex items-center gap-1.5 select-none" title="Verified by Admin">
                          <ShieldCheck size={12} /> Verified
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-400 font-medium flex items-center gap-1 select-none" title="Pending Verification">
                          <Clock size={12} /> Pending
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-white leading-snug mb-1">{paper.subject_name}</h4>
                    <p className="text-xs text-on-surface-variant mb-4">Exam Year: {paper.exam_year}</p>
                  </div>
                  <a
                    href={paper.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full bg-white/5 hover:bg-white/10 text-xs font-semibold py-2.5 rounded-xl border border-white/5 text-center text-white transition-all flex items-center justify-center gap-2 decoration-none"
                  >
                    <Download size={12} />
                    <span>Download Paper</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Library Sidebar */}
        <div className="space-y-6">
          <div className="glass-card rounded-[2rem] p-6 border border-white/5 relative overflow-hidden bg-slate-950/60">
            <h3 className="text-sm uppercase tracking-[0.24em] text-on-surface-variant font-bold mb-4">
              Library Stats
            </h3>
            <div className="space-y-4 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-on-surface-variant">Total uploaded papers</span>
                <span className="font-bold text-white">{papers.length}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-on-surface-variant">Verified by administrators</span>
                <span className="font-bold text-green-400">{verifiedPapers}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-on-surface-variant">Pending peer checks</span>
                <span className="font-bold text-amber-400">{pendingPapers}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Upload Paper Modal Overlay */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="glass-card w-full max-w-md p-6 rounded-[2rem] border border-white/10 relative">
            <h3 className="text-xl font-bold text-white mb-4">Submit Question Paper</h3>
            <form onSubmit={handleUploadPaper} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Programme</label>
                  <select
                    value={programmeCode}
                    onChange={(e) => setProgrammeCode(e.target.value)}
                    className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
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
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Semester</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Subject Name</label>
                <input
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="e.g. Operating Systems"
                  className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Year of Course</label>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Exam Year</label>
                  <input
                    type="number"
                    min={2000}
                    max={2030}
                    value={examYear}
                    onChange={(e) => setExamYear(Number(e.target.value))}
                    className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Paper Document URL</label>
                <input
                  type="text"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  placeholder="e.g. https://drive.google.com/... or PDF link"
                  className="w-full input-well px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white outline-none focus:border-primary text-sm"
                />
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="flex-1 py-3 border border-white/10 hover:bg-white/5 text-on-surface-variant font-semibold rounded-xl text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 accent-gradient py-3 text-white font-semibold rounded-xl text-sm hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  {submitting ? "Uploading..." : "Submit Paper"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
