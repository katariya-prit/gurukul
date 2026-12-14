import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useTheme } from "../theme/ThemeContext";
import { aiService, type SectionStudentPrediction } from "../../services/aiService";
import StudentAiModal from "./StudentAiModal";

interface LevelPredictionListProps {
  sectionId: number;
  maxItems?: number;
}

export default function LevelPredictionList({ sectionId, maxItems = 10 }: LevelPredictionListProps) {
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion();
  const [predictions, setPredictions] = useState<SectionStudentPrediction[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<SectionStudentPrediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    aiService
      .getSectionSummary(sectionId)
      .then((data) => {
        const sorted = [...(data.students || [])].sort((a, b) => {
          const daysA = a.predicted_days_to_next_level ?? 999;
          const daysB = b.predicted_days_to_next_level ?? 999;
          return daysA - daysB;
        });
        setPredictions(sorted.slice(0, maxItems));
      })
      .catch(() => setError("Could not load predictions. Run the batch job first."))
      .finally(() => setLoading(false));
  }, [sectionId, maxItems]);

  const muted = theme ? "text-slate-300/80" : "text-slate-500";
  const strong = theme ? "text-white" : "text-slate-900";

  return (
    <>
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08 }}
        className={`relative overflow-hidden rounded-[28px] border p-5 sm:p-6 backdrop-blur-2xl ${
          theme
            ? "border-white/15 bg-slate-900/65 shadow-[0_20px_50px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.15)]"
            : "border-white/90 bg-white/80 shadow-[0_20px_50px_rgba(59,130,246,0.12),inset_0_1px_2px_rgba(255,255,255,1)]"
        }`}
      >
        <div
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(circle, rgba(16,185,129,0.4) 0%, rgba(59,130,246,0.4) 60%, transparent 100%)",
            filter: "blur(55px)",
          }}
          className={`pointer-events-none absolute -top-10 right-6 h-48 w-48 rounded-full ${
            theme ? "opacity-60" : "opacity-35"
          }`}
        />

        <div className="relative z-10 mb-4 flex items-start justify-between">
          <div>
            <span className={`inline-block bg-clip-text text-[11px] font-extrabold uppercase tracking-[0.18em] text-transparent ${
              theme ? "bg-gradient-to-r from-cyan-400 to-blue-400" : "bg-gradient-to-r from-[#9b001c] to-rose-500"
            }`}>
              Level Predictions & Suggestions
            </span>
            <h3 className={`mt-1 text-lg font-black ${strong}`}>Days to Next Level</h3>
            <p className={`text-xs font-medium ${muted}`}>Section {sectionId} — click student for suggestions</p>
          </div>
          <span className={`rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold ${muted}`}>
            {predictions.length} students
          </span>
        </div>

        {loading && (
          <div className="relative z-10 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className={`h-12 rounded-xl animate-pulse ${theme ? "bg-slate-800/60" : "bg-slate-100"}`}
              />
            ))}
          </div>
        )}

        {error && !loading && (
          <p className="relative z-10 text-sm text-rose-400">{error}</p>
        )}

        {!loading && !error && predictions.length === 0 && (
          <p className={`relative z-10 text-sm ${muted}`}>No predictions available yet.</p>
        )}

        {!loading && predictions.length > 0 && (
          <div className="relative z-10 space-y-2">
            {predictions.map((p, idx) => {
              const days = p.predicted_days_to_next_level != null ? Math.round(p.predicted_days_to_next_level) : 99;
              const pct = p.confidence != null ? Math.round(p.confidence * 100) : 0;
              const soon = days <= 30;
              const traj = p.trajectory || p.suggestions?.trajectory || (p.at_risk ? "at_risk" : "on_track");

              const badgeColors: Record<string, string> = {
                accelerated: theme ? "text-emerald-300 bg-emerald-500/15" : "text-emerald-700 bg-emerald-50",
                on_track: theme ? "text-blue-300 bg-blue-500/15" : "text-blue-700 bg-blue-50",
                steady: theme ? "text-cyan-300 bg-cyan-500/15" : "text-cyan-700 bg-cyan-50",
                plateaued: theme ? "text-amber-300 bg-amber-500/15" : "text-amber-700 bg-amber-50",
                inconsistent: theme ? "text-purple-300 bg-purple-500/15" : "text-purple-700 bg-purple-50",
                at_risk: theme ? "text-rose-300 bg-rose-500/15" : "text-rose-700 bg-rose-50",
              };

              return (
                <motion.button
                  key={p.student_id}
                  type="button"
                  onClick={() => setSelectedStudent(p)}
                  initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  className={`w-full text-left flex flex-col gap-1.5 rounded-xl border px-3 py-2.5 transition-all duration-150 hover:-translate-y-0.5 ${
                    theme
                      ? "border-white/10 bg-slate-950/30 hover:bg-slate-950/60 hover:border-blue-500/30"
                      : "border-white bg-white/60 hover:bg-white hover:border-red-200 hover:shadow-xs"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-black ${
                      soon
                        ? theme ? "bg-blue-500/20 text-blue-300" : "bg-rose-50 text-[#9b001c]"
                        : theme ? "bg-slate-700/60 text-slate-300" : "bg-slate-100 text-slate-500"
                    }`}>
                      {idx + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`text-xs font-bold truncate ${strong}`}>
                            {p.student_name || `Student #${p.student_id}`}
                          </span>
                          <span className={`rounded-md px-1.5 py-0.2 text-[9px] font-bold uppercase ${badgeColors[traj] || badgeColors.steady}`}>
                            {traj.replace("_", " ")}
                          </span>
                        </div>

                        <span className={`text-[11px] font-bold shrink-0 tabular-nums ${
                          soon ? (theme ? "text-emerald-400" : "text-emerald-600") : muted
                        }`}>
                          {days}d
                        </span>
                      </div>

                      <div className="mt-1 flex items-center gap-2">
                        <div className={`h-1 flex-1 overflow-hidden rounded-full ${
                          theme ? "bg-slate-700/60" : "bg-slate-100"
                        }`}>
                          <div
                            className={`h-full rounded-full ${
                              soon
                                ? "bg-gradient-to-r from-emerald-400 to-cyan-400"
                                : "bg-gradient-to-r from-cyan-400 to-blue-500"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className={`text-[9px] tabular-nums ${muted}`}>{pct}% conf</span>
                      </div>
                    </div>
                  </div>

                  {p.suggestions?.headline && (
                    <p className={`text-[10px] pl-10 pr-1 truncate font-medium ${muted}`}>
                      💡 {p.suggestions.headline}
                    </p>
                  )}
                </motion.button>
              );
            })}
          </div>
        )}
      </motion.div>

      <StudentAiModal
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
      />
    </>
  );
}
