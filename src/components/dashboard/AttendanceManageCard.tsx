import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { LuArrowRight, LuChartNoAxesCombined, LuClipboardCheck, LuUsers } from "react-icons/lu";
import { useTheme } from "../theme/ThemeContext";
import {
    getAttendanceRecords,
    getManageableMembers,
    type AttendanceAccessInfo,
} from "../../services/attendanceService";
import type { AuthUser } from "../../Types/Role-create";

interface AttendanceManageCardProps {
    user: AuthUser | null;
    access: AttendanceAccessInfo;
}

export default function AttendanceManageCard({ user, access }: AttendanceManageCardProps) {
    const { theme } = useTheme();
    const navigate = useNavigate();

    const summary = useMemo(() => {
        const members = getManageableMembers(access, user);
        const suids = new Set(members.map((m) => m.suid));
        const todayIso = new Date().toISOString().slice(0, 10);
        const allRecords = getAttendanceRecords().filter((r) => suids.has(r.memberSuid));
        const todayPresent = allRecords.filter((r) => r.date === todayIso && r.status === "present").length;
        const sectionHeadsCount = members.filter((m) => m.roleCode === "SECHEAD101").length;
        const studentsCount = members.filter((m) => m.roleCode === "STUDENT").length;
        return {
            totalMembers: members.length,
            sectionHeadsCount,
            studentsCount,
            todayPresent,
        };
    }, [access, user]);

    const canManageSectionHeads = access.allowedTargetRoles.includes("SECHEAD101");

    return (
        <button
            type="button"
            onClick={() => navigate("/dashboard/attendance/manage")}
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
                                ? "bg-indigo-500/15 text-indigo-300"
                                : "bg-red-50 text-[#9b001c]"
                        }`}
                    >
                        <LuClipboardCheck className="text-2xl" />
                    </span>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-bold tracking-tight">Attendance Management</h2>
                            <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    theme
                                        ? "bg-slate-800 text-indigo-300"
                                        : "bg-slate-100 text-slate-700"
                                }`}
                            >
                                {canManageSectionHeads ? "Department Head" : "Section Head"}
                            </span>
                        </div>
                        <p className={`mt-1 text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
                            {canManageSectionHeads
                                ? "Take Section Head & Student attendance, view analytics graph and download PDF"
                                : "Take Student attendance in your section, view graph and download PDF"}
                        </p>
                    </div>
                </div>

                <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center self-end sm:self-center rounded-xl transition-transform group-hover:translate-x-1 ${
                        theme
                            ? "bg-indigo-600/20 text-indigo-300"
                            : "bg-red-50 text-[#9b001c]"
                    }`}
                >
                    <LuArrowRight className="text-lg" />
                </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${theme ? "bg-slate-800 text-slate-200" : "bg-slate-100 text-slate-700"}`}>
                    <LuUsers className="text-xs" />
                    Total Roster: {summary.totalMembers}
                </span>
                {canManageSectionHeads && (
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${theme ? "bg-purple-500/15 text-purple-300" : "bg-purple-50 text-purple-700"}`}>
                        Section Heads: {summary.sectionHeadsCount}
                    </span>
                )}
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${theme ? "bg-blue-500/15 text-blue-300" : "bg-blue-50 text-blue-700"}`}>
                    Students: {summary.studentsCount}
                </span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${theme ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"}`}>
                    <LuChartNoAxesCombined className="text-xs" />
                    Graph & PDF Ready
                </span>
            </div>
        </button>
    );
}
