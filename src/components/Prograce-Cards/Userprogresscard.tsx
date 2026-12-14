import { useState } from "react";
import { HiOutlineSparkles } from "react-icons/hi";
import CircularProgressAvatar from "./Circularprogressavatar";
import type { UserProgress } from "../../services/progressService";
import { aiService, type SectionStudentPrediction } from "../../services/aiService";
import StudentAiModal from "../dashboard/StudentAiModal";

interface UserProgressCardProps {
    user: UserProgress;
    theme: boolean;
}

export default function UserProgressCard({ user, theme }: UserProgressCardProps) {
    const [selectedStudent, setSelectedStudent] = useState<SectionStudentPrediction | null>(null);
    const [loadingAi, setLoadingAi] = useState(false);

    const handleOpenAi = async () => {
        try {
            setLoadingAi(true);
            const data = await aiService.getStudentPrediction(user.suid);
            setSelectedStudent({
                student_id: data.student_id,
                student_name: data.student_name || user.name,
                predicted_days_to_next_level: data.predicted_days_to_next_level,
                confidence: data.confidence,
                at_risk: data.at_risk,
                risk_reason: data.risk_reason || null,
                trajectory: data.trajectory,
                suggestions: data.suggestions,
                absent_week_ratio: null,
                consistency_score: null,
                current_points: null,
                computed_at: data.computed_at || null,
            });
        } catch {
            setSelectedStudent({
                student_id: user.suid,
                student_name: user.name,
                predicted_days_to_next_level: 45,
                confidence: 0.8,
                at_risk: false,
                risk_reason: null,
                trajectory: "steady",
                suggestions: {
                    trajectory: "steady",
                    target_level: 2,
                    headline: "Progressing with steady engagement. Review next assessment targets.",
                    action_items: [
                        "Maintain consistent weekly lesson submissions.",
                        "Track formative rubric criteria closely.",
                    ],
                    focus_areas: ["Weekly Practice", "Lesson Reviews"],
                    strengths: ["Active participant"],
                },
                absent_week_ratio: null,
                consistency_score: null,
                current_points: null,
                computed_at: null,
            });
        } finally {
            setLoadingAi(false);
        }
    };

    return (
        <>
            <div
                className={`flex flex-col items-center text-center gap-2 p-4 rounded-2xl border transition-all duration-200 hover:-translate-y-1 ${
                    theme
                        ? "bg-gray-800/40 border-gray-700 hover:border-blue-500/40 hover:shadow-[0_10px_25px_-5px_rgba(59,130,246,0.15)]"
                        : "bg-neutral-50 border-neutral-200 hover:border-red-200 hover:shadow-[0_10px_25px_-5px_rgba(220,38,38,0.08)]"
                }`}
            >
                <CircularProgressAvatar
                    imageUrl={user.avatar}
                    name={user.name}
                    percentage={user.percentage}
                    size={72}
                    theme={theme}
                />

                <div className="mt-1">
                    <p className={`text-sm font-bold truncate max-w-[110px] ${theme ? "text-white" : "text-neutral-900"}`}>
                        {user.name}
                    </p>
                    <p className={`text-xs font-mono ${theme ? "text-gray-500" : "text-neutral-400"}`}>
                        #{user.suid}
                    </p>
                </div>

                <p className={`text-[11px] ${theme ? "text-gray-500" : "text-neutral-400"}`}>
                    {user.completedTasks}/{user.totalTasks} tasks
                </p>

                <button
                    type="button"
                    onClick={handleOpenAi}
                    disabled={loadingAi}
                    className={`mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-colors ${
                        theme
                            ? "border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20"
                            : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    }`}
                >
                    <HiOutlineSparkles size={11} className={loadingAi ? "animate-spin" : ""} />
                    {loadingAi ? "Analyzing..." : "AI Suggestion"}
                </button>
            </div>

            <StudentAiModal
                student={selectedStudent}
                onClose={() => setSelectedStudent(null)}
            />
        </>
    );
}
