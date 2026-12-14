import { useEffect, useMemo, useState } from "react";
import { LuArrowLeft, LuCalendarCheck, LuClock } from "react-icons/lu";
import { HiOutlineCheckCircle, HiOutlineXCircle } from "react-icons/hi";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../../components/theme/ThemeContext";
import { useFunctionalityPreview } from "../../context/FunctionalityPreviewContext";
import {
    getAttendanceAccess,
    getAttendanceRecords,
    getSelfMemberForRole,
    subscribeAttendanceUpdates,
    type AttendanceRecord,
    type AttendanceStatus,
} from "../../services/attendanceService";
import type { AuthUser } from "../../Types/Role-create";

function readUser(): AuthUser | null {
    try {
        const raw = localStorage.getItem("user");
        return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
        return null;
    }
}

const STATUS_BADGE: Record<AttendanceStatus, { label: string; dark: string; light: string }> = {
    present: {
        label: "Present",
        dark: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
        light: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    late: {
        label: "Late",
        dark: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        light: "bg-amber-50 text-amber-700 border-amber-200",
    },
    absent: {
        label: "Absent",
        dark: "bg-red-500/15 text-red-300 border-red-500/30",
        light: "bg-red-50 text-red-700 border-red-200",
    },
};

export default function MyAttendancePage() {
    const { theme } = useTheme();
    const navigate = useNavigate();
    const { preview } = useFunctionalityPreview();
    const [user] = useState<AuthUser | null>(readUser);
    const [statusFilter, setStatusFilter] = useState<"all" | AttendanceStatus>("all");
    const [selectedMonth, setSelectedMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
    const [recordsVersion, setRecordsVersion] = useState(0);

    useEffect(() => {
        return subscribeAttendanceUpdates(() => setRecordsVersion((v) => v + 1));
    }, []);

    const access = useMemo(() => getAttendanceAccess(user, preview), [preview, user, recordsVersion]);
    const selfMember = useMemo(
        () => getSelfMemberForRole(access.effectiveRoleCode, user),
        [access.effectiveRoleCode, user]
    );

    const allMyRecords = useMemo(() => {
        return getAttendanceRecords()
            .filter((row) => row.memberSuid === selfMember.suid)
            .sort((a, b) => b.date.localeCompare(a.date));
    }, [recordsVersion, selfMember.suid]);

    const monthRecords = useMemo(
        () => allMyRecords.filter((row) => row.date.startsWith(selectedMonth)),
        [allMyRecords, selectedMonth]
    );

    const filteredRecords = useMemo(() => {
        if (statusFilter === "all") return monthRecords;
        return monthRecords.filter((row) => row.status === statusFilter);
    }, [monthRecords, statusFilter]);

    const stats = useMemo(() => {
        const total = monthRecords.length;
        const present = monthRecords.filter((r) => r.status === "present").length;
        const late = monthRecords.filter((r) => r.status === "late").length;
        const absent = monthRecords.filter((r) => r.status === "absent").length;
        const rate = total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 0;
        return { total, present, late, absent, rate };
    }, [monthRecords]);

    const calendarDays = useMemo(() => {
        const [yearStr, monthStr] = selectedMonth.split("-");
        const year = Number(yearStr);
        const month = Number(monthStr);
        if (!year || !month) return [];
        const firstDay = new Date(year, month - 1, 1);
        const daysInMonth = new Date(year, month, 0).getDate();
        const leadingBlanks = firstDay.getDay();
        const recordByDate = new Map<string, AttendanceRecord>();
        for (const rec of monthRecords) {
            recordByDate.set(rec.date, rec);
        }

        const cells: Array<{ day: number | null; dateStr: string | null; record: AttendanceRecord | null }> = [];
        for (let i = 0; i < leadingBlanks; i += 1) {
            cells.push({ day: null, dateStr: null, record: null });
        }
        for (let d = 1; d <= daysInMonth; d += 1) {
            const dateStr = `${yearStr}-${monthStr}-${String(d).padStart(2, "0")}`;
            cells.push({ day: d, dateStr, record: recordByDate.get(dateStr) ?? null });
        }
        return cells;
    }, [monthRecords, selectedMonth]);

    const surfaceClass = theme
        ? "border-slate-800 bg-slate-900/70 text-white"
        : "border-slate-200 bg-white text-slate-900 shadow-sm";
    const mutedText = theme ? "text-slate-400" : "text-slate-500";

    return (
        <div className="w-full min-w-0 space-y-6">
            <div className="flex flex-col gap-4 border-b border-inherit pb-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <button
                        type="button"
                        onClick={() => navigate("/dashboard")}
                        className={`mb-2 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                            theme ? "text-blue-300 hover:text-blue-200" : "text-[#9b001c] hover:text-red-700"
                        }`}
                    >
                        <LuArrowLeft />
                        Back to Dashboard
                    </button>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My Daily Attendance</h1>
                    <p className={`mt-1 text-sm ${mutedText}`}>
                        {selfMember.name} · {selfMember.roleLabel}
                        {selfMember.sectionName ? ` · ${selfMember.sectionName}` : ""}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold">
                        <span className={mutedText}>Month:</span>
                        <input
                            type="month"
                            value={selectedMonth}
                            onChange={(event) => setSelectedMonth(event.target.value)}
                            className={`h-10 rounded-xl border px-3 text-sm outline-none ${
                                theme
                                    ? "border-slate-700 bg-slate-800 text-white focus:border-blue-500"
                                    : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#9b001c]"
                            }`}
                        />
                    </label>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                    { label: "Attendance Rate", value: `${stats.rate}%`, icon: <LuCalendarCheck />, accent: theme ? "text-blue-300" : "text-blue-600" },
                    { label: "Present Days", value: String(stats.present), icon: <HiOutlineCheckCircle />, accent: "text-emerald-500" },
                    { label: "Late Days", value: String(stats.late), icon: <LuClock />, accent: "text-amber-500" },
                    { label: "Absent Days", value: String(stats.absent), icon: <HiOutlineXCircle />, accent: "text-red-500" },
                ].map((kpi) => (
                    <div key={kpi.label} className={`rounded-2xl border p-4 ${surfaceClass}`}>
                        <div className="flex items-center justify-between">
                            <span className={`text-xs font-semibold ${mutedText}`}>{kpi.label}</span>
                            <span className={`text-lg ${kpi.accent}`}>{kpi.icon}</span>
                        </div>
                        <p className={`mt-2 text-2xl font-black tabular-nums ${kpi.accent}`}>{kpi.value}</p>
                    </div>
                ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
                <section className={`rounded-2xl border p-4 sm:p-5 lg:col-span-5 ${surfaceClass}`}>
                    <h2 className="text-base font-bold mb-4">Monthly Calendar</h2>
                    <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider mb-2">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName) => (
                            <span key={dayName} className={mutedText}>{dayName}</span>
                        ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                        {calendarDays.map((cell, idx) => {
                            if (!cell.day) {
                                return <div key={`blank-${idx}`} className="h-10 rounded-lg" />;
                            }
                            const status = cell.record?.status;
                            const tileClass = status === "present"
                                ? theme ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/40" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : status === "late"
                                    ? theme ? "bg-amber-500/20 text-amber-200 border-amber-500/40" : "bg-amber-50 text-amber-700 border-amber-200"
                                    : status === "absent"
                                        ? theme ? "bg-red-500/20 text-red-200 border-red-500/40" : "bg-red-50 text-red-700 border-red-200"
                                        : theme ? "bg-slate-800/40 text-slate-400 border-slate-800" : "bg-slate-50 text-slate-500 border-slate-100";

                            return (
                                <div
                                    key={cell.dateStr}
                                    title={cell.record ? `${cell.dateStr}: ${cell.record.status}` : `${cell.dateStr}: No record`}
                                    className={`flex h-10 flex-col items-center justify-center rounded-lg border text-xs font-bold ${tileClass}`}
                                >
                                    <span>{cell.day}</span>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className={`rounded-2xl border p-4 sm:p-5 lg:col-span-7 ${surfaceClass}`}>
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-base font-bold">Daily Log ({filteredRecords.length})</h2>
                        <div className="flex flex-wrap gap-1.5">
                            {(["all", "present", "late", "absent"] as const).map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => setStatusFilter(tab)}
                                    className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition cursor-pointer ${
                                        statusFilter === tab
                                            ? theme ? "bg-blue-600 text-white" : "bg-[#9b001c] text-white"
                                            : theme ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
                                    }`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filteredRecords.length === 0 ? (
                        <p className={`py-8 text-center text-sm ${mutedText}`}>
                            No attendance records found for this month and filter.
                        </p>
                    ) : (
                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                            {filteredRecords.map((row) => {
                                const badge = STATUS_BADGE[row.status];
                                const dateObj = new Date(`${row.date}T00:00:00`);
                                const weekday = dateObj.toLocaleDateString("en-US", { weekday: "short" });
                                return (
                                    <div
                                        key={row.id}
                                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                                            theme ? "border-slate-800 bg-slate-950/40" : "border-slate-100 bg-slate-50/70"
                                        }`}
                                    >
                                        <div>
                                            <p className="text-sm font-semibold">
                                                {row.date} <span className={`text-xs font-normal ${mutedText}`}>({weekday})</span>
                                            </p>
                                            <p className={`text-xs ${mutedText}`}>Marked by: {row.markedBy}</p>
                                        </div>
                                        <span className={`rounded-full border px-3 py-1 text-xs font-bold ${theme ? badge.dark : badge.light}`}>
                                            {badge.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
