import { useMemo, useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import {
    LuCalendarCheck,
    LuChartNoAxesCombined,
    LuCheckCheck,
    LuDownload,
    LuSave,
    LuSearch,
    LuUsers,
    LuX,
} from "react-icons/lu";
import { toast } from "sonner";
import Button from "../../components/common/Button";
import { useTheme } from "../../components/theme/ThemeContext";
import { useFunctionalityPreview } from "../../context/FunctionalityPreviewContext";
import {
    getAttendanceAccess,
    getAttendanceRecords,
    getManageableMembers,
    saveAttendanceBatch,
    type AttendanceRecord,
    type AttendanceStatus,
} from "../../services/attendanceService";
import { exportAttendancePdf } from "../../utils/attendancePdfExport";
import type { AuthUser } from "../../Types/Role-create";

function readUser(): AuthUser | null {
    try {
        const raw = localStorage.getItem("user");
        return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
        return null;
    }
}

export default function AttendanceManagementPage() {
    const { theme } = useTheme();
    const { preview } = useFunctionalityPreview();
    const [user] = useState<AuthUser | null>(readUser);
    const [activeTab, setActiveTab] = useState<"take" | "analytics">("take");
    const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
    const [roleFilter, setRoleFilter] = useState<"all" | "SECHEAD101" | "STUDENT">("all");
    const [sectionFilter, setSectionFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [records, setRecords] = useState<AttendanceRecord[]>(() => getAttendanceRecords());
    const [draftStatuses, setDraftStatuses] = useState<Record<number, AttendanceStatus>>({});
    const [saving, setSaving] = useState(false);

    const access = useMemo(() => getAttendanceAccess(user, preview), [preview, user]);
    const manageableMembers = useMemo(() => getManageableMembers(access, user), [access, user]);

    const sectionOptions = useMemo(() => {
        const map = new Map<number, string>();
        for (const member of manageableMembers) {
            if (member.sectionId && member.sectionName) {
                map.set(member.sectionId, member.sectionName);
            }
        }
        return Array.from(map.entries()).map(([id, name]) => ({ id: String(id), name }));
    }, [manageableMembers]);

    const filteredMembers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return manageableMembers.filter((member) => {
            if (roleFilter !== "all" && member.roleCode !== roleFilter) return false;
            if (sectionFilter !== "all" && String(member.sectionId ?? "") !== sectionFilter) return false;
            if (!q) return true;
            return `${member.name} ${member.suid} ${member.roleLabel} ${member.sectionName ?? ""}`
                .toLowerCase()
                .includes(q);
        });
    }, [manageableMembers, roleFilter, searchQuery, sectionFilter]);

    const existingForDate = useMemo(() => {
        const map = new Map<number, AttendanceStatus>();
        for (const rec of records) {
            if (rec.date === selectedDate) {
                map.set(rec.memberSuid, rec.status);
            }
        }
        return map;
    }, [records, selectedDate]);

    const getMemberStatus = (suid: number): AttendanceStatus =>
        draftStatuses[suid] ?? existingForDate.get(suid) ?? "present";

    const setMemberStatus = (suid: number, status: AttendanceStatus) => {
        setDraftStatuses((prev) => ({ ...prev, [suid]: status }));
    };

    const markAll = (status: AttendanceStatus) => {
        const next: Record<number, AttendanceStatus> = { ...draftStatuses };
        for (const member of filteredMembers) {
            next[member.suid] = status;
        }
        setDraftStatuses(next);
    };

    const handleSaveAttendance = () => {
        if (filteredMembers.length === 0) return;
        setSaving(true);
        try {
            const markedByLabel =
                access.effectiveRoleCode === "HEAD100"
                    ? "Department Head"
                    : access.effectiveRoleCode === "SECHEAD101"
                        ? "Section Head"
                        : user?.roleName || "Manager";
            const updates = filteredMembers.map((member) => ({
                member,
                status: getMemberStatus(member.suid),
            }));
            const nextRecords = saveAttendanceBatch(selectedDate, updates, markedByLabel);
            setRecords(nextRecords);
            setDraftStatuses({});
            toast.success(`Attendance saved for ${updates.length} members on ${selectedDate}.`);
        } finally {
            setSaving(false);
        }
    };

    const manageableSuidSet = useMemo(
        () => new Set(manageableMembers.map((m) => m.suid)),
        [manageableMembers]
    );

    const analyticsRecords = useMemo(() => {
        return records.filter((rec) => {
            if (!manageableSuidSet.has(rec.memberSuid)) return false;
            if (roleFilter !== "all" && rec.memberRoleCode !== roleFilter) return false;
            if (sectionFilter !== "all" && String(rec.sectionId ?? "") !== sectionFilter) return false;
            return true;
        });
    }, [manageableSuidSet, records, roleFilter, sectionFilter]);

    const chartPoints = useMemo(() => {
        const byDate = new Map<string, { present: number; late: number; absent: number }>();
        for (const rec of analyticsRecords) {
            const bucket = byDate.get(rec.date) ?? { present: 0, late: 0, absent: 0 };
            bucket[rec.status] += 1;
            byDate.set(rec.date, bucket);
        }
        return Array.from(byDate.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .slice(-14)
            .map(([date, counts]) => ({
                dateLabel: date.slice(5),
                ...counts,
            }));
    }, [analyticsRecords]);

    const analyticsSummary = useMemo(() => {
        const totalRecords = analyticsRecords.length;
        const presentCount = analyticsRecords.filter((r) => r.status === "present").length;
        const lateCount = analyticsRecords.filter((r) => r.status === "late").length;
        const absentCount = analyticsRecords.filter((r) => r.status === "absent").length;
        const attendanceRate = totalRecords > 0
            ? Math.round(((presentCount + lateCount * 0.5) / totalRecords) * 100)
            : 0;
        return { totalRecords, presentCount, lateCount, absentCount, attendanceRate };
    }, [analyticsRecords]);

    const handleDownloadPdf = () => {
        try {
            const roleScopeLabel = access.effectiveRoleCode === "HEAD100"
                ? "Department Head (Section Heads & Students)"
                : "Section Head (Students)";
            exportAttendancePdf({
                title: "Gurukul Attendance Analytics Report",
                subtitle: `${roleScopeLabel} · ${analyticsRecords.length} records`,
                summary: analyticsSummary,
                chartPoints,
                rows: analyticsRecords.slice(0, 120).map((rec) => ({
                    date: rec.date,
                    name: rec.memberName,
                    suid: rec.memberSuid,
                    role: rec.memberRoleLabel,
                    section: rec.sectionName ?? "Department Level",
                    status: rec.status,
                })),
            });
            toast.success("Attendance graph & data PDF downloaded.");
        } catch (pdfError) {
            toast.error(pdfError instanceof Error ? pdfError.message : "Could not generate PDF.");
        }
    };

    const surfaceClass = theme
        ? "border-slate-800 bg-slate-900/70 text-white"
        : "border-slate-200 bg-white text-slate-900 shadow-sm";
    const mutedText = theme ? "text-slate-400" : "text-slate-500";

    if (!access.canManageAttendance) {
        return (
            <div className={`rounded-2xl border p-8 text-center ${surfaceClass}`}>
                <LuCalendarCheck className="mx-auto text-4xl opacity-60 mb-3" />
                <h1 className="text-xl font-bold">Attendance Management Unavailable</h1>
                <p className={`mt-2 text-sm max-w-md mx-auto ${mutedText}`}>
                    Only roles with Attendance create or edit permission (such as Department Head or Section Head) can take attendance.
                </p>
            </div>
        );
    }

    const canManageSectionHeads = access.allowedTargetRoles.includes("SECHEAD101");

    return (
        <div className="w-full min-w-0 space-y-6">
            <div className="flex flex-col gap-4 border-b border-inherit pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            theme ? "bg-blue-500/15 text-blue-300" : "bg-red-50 text-[#9b001c]"
                        }`}>
                            {access.effectiveRoleCode === "HEAD100" ? "Department Head View" : "Section Head View"}
                        </span>
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Attendance Management</h1>
                    <p className={`mt-1 text-sm ${mutedText}`}>
                        {canManageSectionHeads
                            ? "Take attendance for Section Heads and Students, view analytics graphs, and export PDF reports."
                            : "Take attendance for Students in your section, view analytics graphs, and export PDF reports."}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setActiveTab("take")}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                            activeTab === "take"
                                ? theme ? "bg-blue-600 text-white" : "bg-[#9b001c] text-white"
                                : theme ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                    >
                        <LuUsers />
                        Take Attendance
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("analytics")}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                            activeTab === "analytics"
                                ? theme ? "bg-blue-600 text-white" : "bg-[#9b001c] text-white"
                                : theme ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                    >
                        <LuChartNoAxesCombined />
                        Graph & PDF Report
                    </button>
                </div>
            </div>

            <div className={`rounded-2xl border p-4 ${surfaceClass}`}>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {activeTab === "take" && (
                        <div>
                            <label className={`block text-xs font-semibold mb-1 ${mutedText}`}>Date</label>
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(event) => {
                                    setSelectedDate(event.target.value);
                                    setDraftStatuses({});
                                }}
                                className={`h-11 w-full rounded-xl border px-3 text-sm outline-none ${
                                    theme
                                        ? "border-slate-700 bg-slate-800 text-white focus:border-blue-500"
                                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#9b001c]"
                                }`}
                            />
                        </div>
                    )}

                    <div>
                        <label className={`block text-xs font-semibold mb-1 ${mutedText}`}>Role Scope</label>
                        <select
                            value={roleFilter}
                            onChange={(event) => setRoleFilter(event.target.value as "all" | "SECHEAD101" | "STUDENT")}
                            className={`h-11 w-full rounded-xl border px-3 text-sm outline-none ${
                                theme
                                    ? "border-slate-700 bg-slate-800 text-white focus:border-blue-500"
                                    : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#9b001c]"
                            }`}
                        >
                            <option value="all">
                                {canManageSectionHeads ? "All (Section Heads & Students)" : "Students"}
                            </option>
                            {canManageSectionHeads && <option value="SECHEAD101">Section Heads Only</option>}
                            <option value="STUDENT">Students Only</option>
                        </select>
                    </div>

                    {sectionOptions.length > 0 && (
                        <div>
                            <label className={`block text-xs font-semibold mb-1 ${mutedText}`}>Section</label>
                            <select
                                value={sectionFilter}
                                onChange={(event) => setSectionFilter(event.target.value)}
                                className={`h-11 w-full rounded-xl border px-3 text-sm outline-none ${
                                    theme
                                        ? "border-slate-700 bg-slate-800 text-white focus:border-blue-500"
                                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#9b001c]"
                                }`}
                            >
                                <option value="all">All Sections</option>
                                {sectionOptions.map((sec) => (
                                    <option key={sec.id} value={sec.id}>
                                        {sec.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {activeTab === "take" && (
                        <div>
                            <label className={`block text-xs font-semibold mb-1 ${mutedText}`}>Search</label>
                            <div className="relative flex h-11 items-center">
                                <LuSearch className={`pointer-events-none absolute left-3 text-base ${mutedText}`} />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(event) => setSearchQuery(event.target.value)}
                                    placeholder="Name or SUID..."
                                    className={`h-11 w-full rounded-xl border pl-9 pr-8 text-sm outline-none ${
                                        theme
                                            ? "border-slate-700 bg-slate-800 text-white focus:border-blue-500"
                                            : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#9b001c]"
                                    }`}
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery("")}
                                        className={`absolute right-2.5 ${mutedText}`}
                                    >
                                        <LuX className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {activeTab === "take" ? (
                <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${surfaceClass}`}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="text-base font-bold">Roster ({filteredMembers.length})</h2>
                            <p className={`text-xs ${mutedText}`}>
                                Super Admin accounts are excluded from attendance marking.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => markAll("present")}
                                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                    theme
                                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                            >
                                <LuCheckCheck />
                                All Present
                            </button>
                            <button
                                type="button"
                                onClick={() => markAll("absent")}
                                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                    theme
                                        ? "border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                                        : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                                }`}
                            >
                                <LuX />
                                All Absent
                            </button>
                            <Button
                                leftIcon={<LuSave />}
                                isLoading={saving}
                                onClick={handleSaveAttendance}
                                className="min-h-[40px]"
                            >
                                Save Attendance
                            </Button>
                        </div>
                    </div>

                    <div className={`hidden md:block overflow-x-auto rounded-xl border ${theme ? "border-slate-800" : "border-slate-200"}`}>
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${theme ? "border-slate-800 bg-slate-800/60 text-slate-400" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                                    <th className="px-4 py-3">Member</th>
                                    <th className="px-4 py-3">SUID</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Section</th>
                                    <th className="px-4 py-3 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className={`divide-y ${theme ? "divide-slate-800" : "divide-slate-100"}`}>
                                {filteredMembers.map((member) => {
                                    const currentStatus = getMemberStatus(member.suid);
                                    return (
                                        <tr key={member.suid}>
                                            <td className="px-4 py-3 font-semibold text-sm">{member.name}</td>
                                            <td className={`px-4 py-3 text-xs font-mono ${mutedText}`}>#{member.suid}</td>
                                            <td className="px-4 py-3">
                                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                                    member.roleCode === "SECHEAD101"
                                                        ? theme ? "bg-purple-500/15 text-purple-300" : "bg-purple-50 text-purple-700"
                                                        : theme ? "bg-blue-500/15 text-blue-300" : "bg-blue-50 text-blue-700"
                                                }`}>
                                                    {member.roleLabel}
                                                </span>
                                            </td>
                                            <td className={`px-4 py-3 text-sm ${mutedText}`}>{member.sectionName ?? "Department"}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-1.5">
                                                    {(["present", "late", "absent"] as const).map((status) => {
                                                        const active = currentStatus === status;
                                                        const activeStyle = status === "present"
                                                            ? "bg-emerald-600 text-white"
                                                            : status === "late"
                                                                ? "bg-amber-500 text-white"
                                                                : "bg-red-600 text-white";
                                                        return (
                                                            <button
                                                                key={status}
                                                                type="button"
                                                                onClick={() => setMemberStatus(member.suid, status)}
                                                                className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition cursor-pointer ${
                                                                    active
                                                                        ? activeStyle
                                                                        : theme ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                                }`}
                                                            >
                                                                {status}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="space-y-3 md:hidden">
                        {filteredMembers.map((member) => {
                            const currentStatus = getMemberStatus(member.suid);
                            return (
                                <article
                                    key={member.suid}
                                    className={`rounded-xl border p-3.5 space-y-3 ${theme ? "border-slate-800 bg-slate-950/40" : "border-slate-200 bg-slate-50/70"}`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-bold">{member.name}</p>
                                            <p className={`text-xs ${mutedText}`}>
                                                #{member.suid} · {member.roleLabel} {member.sectionName ? `· ${member.sectionName}` : ""}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        {(["present", "late", "absent"] as const).map((status) => {
                                            const active = currentStatus === status;
                                            const activeStyle = status === "present"
                                                ? "bg-emerald-600 text-white"
                                                : status === "late"
                                                    ? "bg-amber-500 text-white"
                                                    : "bg-red-600 text-white";
                                            return (
                                                <button
                                                    key={status}
                                                    type="button"
                                                    onClick={() => setMemberStatus(member.suid, status)}
                                                    className={`min-h-[40px] rounded-lg text-xs font-bold capitalize transition ${
                                                        active
                                                            ? activeStyle
                                                            : theme ? "bg-slate-800 text-slate-300" : "bg-white border border-slate-200 text-slate-600"
                                                    }`}
                                                >
                                                    {status}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </section>
            ) : (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        {[
                            { label: "Attendance Rate", value: `${analyticsSummary.attendanceRate}%`, color: theme ? "text-blue-300" : "text-blue-600" },
                            { label: "Present", value: String(analyticsSummary.presentCount), color: "text-emerald-500" },
                            { label: "Late", value: String(analyticsSummary.lateCount), color: "text-amber-500" },
                            { label: "Absent", value: String(analyticsSummary.absentCount), color: "text-red-500" },
                        ].map((kpi) => (
                            <div key={kpi.label} className={`rounded-2xl border p-4 ${surfaceClass}`}>
                                <p className={`text-xs font-semibold ${mutedText}`}>{kpi.label}</p>
                                <p className={`mt-2 text-2xl font-black tabular-nums ${kpi.color}`}>{kpi.value}</p>
                            </div>
                        ))}
                    </div>

                    <section className={`rounded-2xl border p-4 sm:p-5 ${surfaceClass}`}>
                        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base font-bold">Attendance Trend Graph</h2>
                                <p className={`text-xs ${mutedText}`}>
                                    Daily Present, Late, and Absent distribution across recent sessions
                                </p>
                            </div>
                            <Button
                                leftIcon={<LuDownload />}
                                onClick={handleDownloadPdf}
                                className="min-h-[42px] w-full sm:w-auto"
                            >
                                Download PDF Report
                            </Button>
                        </div>

                        <div className="h-72 w-full min-w-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartPoints}>
                                    <CartesianGrid strokeDasharray="3 3" stroke={theme ? "#1e293b" : "#e2e8f0"} />
                                    <XAxis dataKey="dateLabel" stroke={theme ? "#94a3b8" : "#64748b"} fontSize={12} />
                                    <YAxis stroke={theme ? "#94a3b8" : "#64748b"} fontSize={12} allowDecimals={false} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: theme ? "#0f172a" : "#ffffff",
                                            borderColor: theme ? "#334155" : "#e2e8f0",
                                            borderRadius: "12px",
                                            color: theme ? "#f8fafc" : "#0f172a",
                                        }}
                                    />
                                    <Legend />
                                    <Bar dataKey="present" name="Present" stackId="a" fill="#16a34a" radius={[0, 0, 0, 0]} />
                                    <Bar dataKey="late" name="Late" stackId="a" fill="#d97706" radius={[0, 0, 0, 0]} />
                                    <Bar dataKey="absent" name="Absent" stackId="a" fill="#dc2626" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
