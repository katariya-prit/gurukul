import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { HiX, HiOutlineLightningBolt, HiOutlineSparkles, HiOutlineCheckCircle } from "react-icons/hi";
import { useTheme } from "../theme/ThemeContext";
import type { SectionStudentPrediction } from "../../services/aiService";

interface StudentAiModalProps {
  student: SectionStudentPrediction | null;
  onClose: () => void;
}

export default function StudentAiModal({ student, onClose }: StudentAiModalProps) {
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion();

  if (!student) return null;

  const sug = student.suggestions;
  const traj = student.trajectory || sug?.trajectory || (student.at_risk ? "at_risk" : "on_track");
  const days = student.predicted_days_to_next_level != null ? Math.round(student.predicted_days_to_next_level) : null;
  const conf = student.confidence != null ? Math.round(student.confidence * 100) : 0;

  const trajectoryBadge = {
    accelerated: {
      label: "Accelerated",
      className: theme ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    on_track: {
      label: "On Track",
      className: theme ? "bg-blue-500/20 text-blue-300 border-blue-500/30" : "bg-blue-50 text-blue-700 border-blue-200",
    },
    steady: {
      label: "Steady",
      className: theme ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/30" : "bg-cyan-50 text-cyan-700 border-cyan-200",
    },
    plateaued: {
      label: "Plateaued",
      className: theme ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "bg-amber-50 text-amber-700 border-amber-200",
    },
    inconsistent: {
      label: "Inconsistent",
      className: theme ? "bg-purple-500/20 text-purple-300 border-purple-500/30" : "bg-purple-50 text-purple-700 border-purple-200",
    },
    at_risk: {
      label: "At Risk",
      className: theme ? "bg-rose-500/20 text-rose-300 border-rose-500/30" : "bg-rose-50 text-rose-700 border-rose-200",
    },
  }[traj] || {
    label: "Steady",
    className: theme ? "bg-slate-700 text-slate-300 border-slate-600" : "bg-slate-100 text-slate-700 border-slate-200",
  };

  const strong = theme ? "text-white" : "text-slate-900";
  const muted = theme ? "text-slate-400" : "text-slate-500";

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
        />

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.2 }}
          className={`relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border p-6 sm:p-7 shadow-2xl backdrop-blur-2xl ${
            theme
              ? "border-white/15 bg-slate-900/90 text-white shadow-black/60"
              : "border-white/80 bg-white/95 text-slate-900 shadow-xl shadow-slate-200/50"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${trajectoryBadge.className}`}>
                  {trajectoryBadge.label}
                </span>
                <span className={`text-xs font-mono ${muted}`}>#{student.student_id}</span>
              </div>
              <h3 className={`mt-1.5 text-2xl font-black ${strong}`}>
                {student.student_name || `Student #${student.student_id}`}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ${
                theme ? "border-white/10 hover:bg-white/10 text-slate-400 hover:text-white" : "border-slate-200 hover:bg-slate-100 text-slate-600"
              }`}
            >
              <HiX size={18} />
            </button>
          </div>

          <div className={`mt-4 grid grid-cols-3 gap-2.5 rounded-2xl border p-3 ${
            theme ? "border-white/10 bg-slate-950/40" : "border-slate-100 bg-slate-50"
          }`}>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${muted}`}>Next Level In</p>
              <p className={`text-xl font-black tabular-nums ${days !== null && days <= 30 ? (theme ? "text-emerald-400" : "text-emerald-600") : strong}`}>
                {days !== null ? `${days}d` : "—"}
              </p>
            </div>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${muted}`}>AI Confidence</p>
              <p className={`text-xl font-black tabular-nums ${strong}`}>{conf}%</p>
            </div>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${muted}`}>Current Score</p>
              <p className={`text-xl font-black tabular-nums ${strong}`}>{student.current_points ? Math.round(student.current_points) : "0"}</p>
            </div>
          </div>

          {sug?.headline && (
            <div className={`mt-4 flex items-start gap-3 rounded-2xl border p-3.5 ${
              student.at_risk
                ? theme ? "border-rose-500/30 bg-rose-950/20 text-rose-200" : "border-rose-200 bg-rose-50 text-rose-900"
                : theme ? "border-blue-500/20 bg-blue-950/20 text-blue-200" : "border-blue-100 bg-blue-50/80 text-blue-950"
            }`}>
              <HiOutlineLightningBolt className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="flex-1 text-xs font-medium leading-relaxed">
                {sug.headline}
              </div>
            </div>
          )}

          {sug?.action_items && sug.action_items.length > 0 && (
            <div className="mt-4">
              <p className={`text-xs font-bold uppercase tracking-wider ${muted} mb-2 flex items-center gap-1.5`}>
                <HiOutlineSparkles size={14} className={theme ? "text-cyan-400" : "text-rose-600"} />
                Recommended Action Items for Teachers
              </p>
              <div className="space-y-1.5">
                {sug.action_items.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs ${
                      theme ? "border-white/10 bg-slate-950/30" : "border-slate-100 bg-white shadow-xs"
                    }`}
                  >
                    <HiOutlineCheckCircle className={`mt-0.5 h-4 w-4 shrink-0 ${theme ? "text-blue-400" : "text-[#9b001c]"}`} />
                    <span className="flex-1 font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sug?.focus_areas && sug.focus_areas.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className={`text-[11px] font-bold ${muted} mr-1`}>Focus:</span>
              {sug.focus_areas.map((fa, idx) => (
                <span
                  key={idx}
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${
                    theme ? "border-white/10 bg-white/5 text-slate-300" : "border-slate-200 bg-slate-100 text-slate-700"
                  }`}
                >
                  {fa}
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
            <span className={`text-[10px] ${muted}`}>
              Analyzed via Local LightGBM & ONNX Pipeline
            </span>
            <button
              type="button"
              onClick={onClose}
              className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                theme ? "bg-white/10 hover:bg-white/20 text-white" : "bg-slate-900 hover:bg-slate-800 text-white"
              }`}
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
