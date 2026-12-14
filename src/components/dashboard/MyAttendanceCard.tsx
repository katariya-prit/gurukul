import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { LuArrowRight, LuCalendarCheck } from "react-icons/lu";
import { useTheme } from "../theme/ThemeContext";
import {
    getAttendanceRecords,
    getSelfMemberForRole,
    type AttendanceStatus,
} from "../../services/attendanceService";
import type { AuthUser } from "../../Types/Role-create";

interface MyAttendanceCardProps {
    user: AuthUser | null;
    effectiveRoleCode: string;
}

const STATUS_DOT: Record<AttendanceStatus, string> = {
    present: "bg-emerald-500 text-white",
    late: "bg-amber-500 text-white",
    absent: "bg-red-500 text-white",
};

export default function MyAttendanceCard({ user, effectiveRoleCode }: MyAttendanceCardProps) {
    const { theme } = useTheme();
    const navigate = useNavigate();

    const selfMember = useMemo(
        () => getSelfMemberForRole(effectiveRoleCode, user),
        [effectiveRoleCode, user]
    );

    const summary = useMemo(() => {
        const records = getAttendanceRecords()
            .filter((row) => row.memberSuid === selfMember.suid)
            .sort((a, b) => b.date.localeCompare(a.date));

        const total = records.length;
        const present = records.filter((r) => r.status === "present").length;
        const late = records.filter((r) => r.status === "late").length;
        const absent = records.filter((r) => r.status === "absent").length;
        const percentage = total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 0;
        const recent = records.slice(0, 7).reverse();
        return { total, present, late, absent, percentage, recent };
    }, [selfMember.suid]);

    return (
        <button
            type="button"
            onClick={() => navigate("/dashboard/attendance/my")}
            className={`group w-full rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                theme
                    ? "border-slate-800 bg-slate-900/75 text-white hover:border-blue-500/40 focus-visible:outline-blue-400"
                    : "border-slate-200 bg-white text-slate-900 shadow-sm hover:border-red-300 focus-visible:outline-[#9b001c]"
            }`}
        >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5 min-w-0">
                    <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                            theme
                                ? "bg-blue-500/15 text-blue-300"
                                : "bg-red-50 text-[#9b001c]"
                        }`}
                    >
                        <LuCalendarCheck className="text-2xl" />
                    </span>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-bold tracking-tight">My Attendance</h2>
                            <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    theme
                                        ? "bg-slate-800 text-blue-300"
                                        : "bg-slate-100 text-slate-700"
                                }`}
                            >
                                {selfMember.name} · {selfMember.roleLabel}
                            </span>
                        </div>
                        <p className={`mt-1 text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
                            Click to view your complete daily attendance calendar and history
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right">
                        <p className="text-2xl font-black tabular-nums">{summary.percentage}%</p>
                        <p className={`text-[11px] font-semibold ${theme ? "text-slate-400" : "text-slate-500"}`}>
                            Overall progress
                        </p>
                    </div>
                    <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:translate-x-1 ${
                            theme
                                ? "bg-blue-600/20 text-blue-300"
                                : "bg-red-50 text-[#9b001c]"
                        }`}
                    >
                        <LuArrowRight className="text-lg" />
                    </span>
                </div>
            </div>

            <div className="mt-4">
                <div className={`h-2.5 w-full overflow-hidden rounded-full ${theme ? "bg-slate-800" : "bg-slate-100"}`}>
                    <div
                        className={`h-full rounded-full transition-all duration-500 ${
                            theme
                                ? "bg-linear-to-r from-blue-500 to-indigo-400"
                                : "bg-linear-to-r from-[#9b001c] to-rose-500"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, summary.percentage))}%` }}
                    />
                </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${theme ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"}`}>
                        Present: {summary.present}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${theme ? "bg-amber-500/15 text-amber-300" : "bg-amber-50 text-amber-700"}`}>
                        Late: {summary.late}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${theme ? "bg-red-500/15 text-red-300" : "bg-red-50 text-red-700"}`}>
                        Absent: {summary.absent}
                    </span>
                </div>

                <div className="flex items-center gap-1.5">
                    <span className={`mr-1 text-[11px] font-medium ${theme ? "text-slate-400" : "text-slate-500"}`}>
                        Last 7 days:
                    </span>
                    {summary.recent.map((row) => (
                        <span
                            key={row.id}
                            title={`${row.date}: ${row.status}`}
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold uppercase ${STATUS_DOT[row.status]}`}
                        >
                            {row.status[0]}
                        </span>
                    ))}
                </div>
            </div>
        </button>
    );
}
