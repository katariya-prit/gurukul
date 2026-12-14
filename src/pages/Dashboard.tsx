import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useTheme } from "../components/theme/ThemeContext";
import SparklineStatCard, { type SparklinePoint } from "../components/dashboard/SparklineStatCard";
import LevelBadge from "../components/dashboard/Levelbadge";
import GrowthCard, { type GrowthItem } from "../components/dashboard/GrowthCard";
import LevelCard from "../components/dashboard/LevelCard";
import AiInsightsPanel from "../components/dashboard/AiInsightsPanel";
import LevelPredictionList from "../components/dashboard/LevelPredictionList";
import AtRiskList from "../components/dashboard/AtRiskList";
import AiStatusCard from "../components/dashboard/AiStatusCard";
import MyAttendanceCard from "../components/dashboard/MyAttendanceCard";
import AttendanceManageCard from "../components/dashboard/AttendanceManageCard";
import { STATIC_LEVEL } from "../components/dashboard/levelSystem";
import { useFunctionalityPreview } from "../context/FunctionalityPreviewContext";
import { getAttendanceAccess, subscribeAttendanceUpdates } from "../services/attendanceService";
import { functionalityManagerService } from "../pages/FunctionalityManager/services/functionalityManagerService";
import {
    HiOutlineOfficeBuilding,
    HiOutlineUserGroup,
    HiOutlineShieldCheck,
    HiOutlineAcademicCap,
} from "react-icons/hi";
import type { AuthUser } from "../Types/Role-create";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333";

interface GrowthData {
    overall: number;
    change?: number | null;
    items: GrowthItem[];
}

interface DashboardStatsResponse {
    cards: { label: string; value: number; subLabel: string; trend?: SparklinePoint[] }[];
    growth?: GrowthData;
}

interface GrowthCopy {
    title: string;
    subtitle: string;
    itemsTitle: string;
    levelHeading: string;
}

function getGrowthCopy(roleCode: string | undefined): GrowthCopy {
    switch (roleCode) {
        case "SUPER_ADMIN":
            return {
                title: "Overall growth",
                subtitle: "All departments combined",
                itemsTitle: "Growth by role",
                levelHeading: "Gurukul level",
            };
        case "HEAD100":
            return {
                title: "Department growth",
                subtitle: "Your department",
                itemsTitle: "Growth by role",
                levelHeading: "Department level",
            };
        case "SECHEAD101":
            return {
                title: "Section growth",
                subtitle: "Your section",
                itemsTitle: "Growth by role",
                levelHeading: "Section level",
            };
        case "STUDENT":
            return {
                title: "My progress",
                subtitle: "Your overall progress",
                itemsTitle: "Progress by lesson type",
                levelHeading: "Your level",
            };
        default:
            return {
                title: "Overall growth",
                subtitle: "Your overall progress",
                itemsTitle: "Breakdown",
                levelHeading: "Your level",
            };
    }
}

function getStoredDashboardUser(): AuthUser | null {
    const data = localStorage.getItem("user");
    if (!data) return null;

    try {
        const parsedUser = JSON.parse(data) as AuthUser;
        if (typeof parsedUser.permissions === "string") {
            try {
                parsedUser.permissions = JSON.parse(parsedUser.permissions);
            } catch (error) {
                console.error("Failed to parse dashboard user permissions", error);
                parsedUser.permissions = {};
            }
        }
        return parsedUser;
    } catch (error) {
        console.error("Failed to parse dashboard user", error);
        return null;
    }
}

export default function Dashboard() {
    const { theme } = useTheme();
    const shouldReduceMotion = useReducedMotion();
    const { preview } = useFunctionalityPreview();
    const [user] = useState<AuthUser | null>(getStoredDashboardUser);
    const [, setAttendanceVersion] = useState(0);

    useEffect(() => {
        return subscribeAttendanceUpdates(() => setAttendanceVersion((v) => v + 1));
    }, []);

    useEffect(() => {
        if (!user || user.roleCode === "SUPER_ADMIN" || !user.departmentId) return;
        void functionalityManagerService
            .getFunctionalitiesByDepartment(Number(user.departmentId))
            .catch(() => undefined);
    }, [user]);

    const attendanceAccess = getAttendanceAccess(user, preview);
    const [range, setRange] = useState<"week" | "month">("month");
    const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [aiSectionIds, setAiSectionIds] = useState<number[]>([1, 2, 3]);
    const [selectedSectionId, setSelectedSectionId] = useState<number>(1);

    useEffect(() => {
        if (!user) return;

        const fetchStats = async () => {
            try {
                setLoading(true);

                const params = new URLSearchParams({
                    role: user.roleCode,
                    range,
                });
                if (user.departmentId != null) params.set("departmentId", String(user.departmentId));
                if (user.sectionId != null) params.set("sectionId", String(user.sectionId));
                const userId = user.id ?? user.suid;
                if (userId != null) params.set("suid", String(userId));

                const token = localStorage.getItem("token");
                const res = await fetch(`${API_URL}/dashboard/stats?${params.toString()}`, {
                    cache: "no-store",
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                });
                const json = await res.json();

                if (json.success) {
                    setStats(json.data);
                } else {
                    console.error("Dashboard stats request failed", json.message);
                }
            } catch (err) {
                console.error("Failed to load dashboard stats", err);
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, [user, range]);

    useEffect(() => {
        if (!user || user.roleCode !== "SUPER_ADMIN") return;

        const fetchSections = async () => {
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(`${API_URL}/sections`, {
                    cache: "no-store",
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                });
                if (!res.ok) return;
                const json = await res.json();
                const list = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
                const ids = list
                    .map((item: { section_id?: number; sectionId?: number; id?: number }) =>
                        Number(item.section_id ?? item.sectionId ?? item.id)
                    )
                    .filter((id: number) => Number.isFinite(id) && id > 0);
                if (ids.length > 0) {
                    setAiSectionIds(ids);
                    setSelectedSectionId(ids[0]);
                }
            } catch {
                setAiSectionIds([1, 2, 3]);
            }
        };

        fetchSections();
    }, [user]);

    const cardIcons = [
        <HiOutlineOfficeBuilding size={18} />,
        <HiOutlineUserGroup size={18} />,
        <HiOutlineAcademicCap size={18} />,
        <HiOutlineShieldCheck size={18} />,
    ];
    const cardColors: ("red" | "blue" | "green" | "purple" | "amber")[] = ["red", "blue", "green", "purple"];

    const isStudent = user?.roleCode === "STUDENT";
    const userLabel = user?.username || user?.roleName || user?.roleCode?.toLowerCase() || "there";
    const growthCopy = getGrowthCopy(user?.roleCode);
    const growth = stats?.growth;

    const filteredCards = (stats?.cards || [])
        .filter(
            (card) =>
                !card.label.toLowerCase().includes("pending") &&
                !card.label.toLowerCase().includes("approval")
        )
        .slice(0, 3);

    const firstCard = filteredCards[0];
    const remainingCards = filteredCards.slice(1, 3);

    return (
        <div className={`dashboard-canvas space-y-6 ${theme ? "dashboard-canvas--dark" : "dashboard-canvas--light"}`}>
            {/* Header */}
            <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"
            >
                <div>
                    <h1 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${theme ? "text-white" : "text-gray-900"}`}>
                        Welcome back, <span className={theme ? "text-blue-300" : "text-[#9b001c]"}>{userLabel}</span>
                    </h1>
                    <p className={`mt-1.5 text-sm ${theme ? "text-gray-400" : "text-gray-500"}`}>
                        {isStudent ? "A little progress each day adds up." : "Here is what is happening across your Gurukul."}
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {isStudent && <LevelBadge level={STATIC_LEVEL.level} />}
                    <div className={`flex rounded-xl border p-1 ${theme ? "border-gray-700/80 bg-gray-800/70" : "border-gray-200 bg-white/80"}`}>
                        {(["week", "month"] as const).map((period) => (
                            <button
                                key={period}
                                type="button"
                                onClick={() => setRange(period)}
                                aria-pressed={range === period}
                                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-200 ${range === period
                                        ? theme
                                            ? "bg-gray-700 text-white shadow-sm"
                                            : "bg-white text-gray-900 shadow-sm"
                                        : theme
                                            ? "text-gray-400 hover:text-gray-200"
                                            : "text-gray-500 hover:text-gray-800"
                                    }`}
                            >
                                {period === "week" ? "1 Week" : "1 Month"}
                            </button>
                        ))}
                    </div>
                </div>
            </motion.div>

            {(attendanceAccess.canViewMyAttendance || attendanceAccess.canManageAttendance) && (
                <div className={`grid grid-cols-1 gap-5 ${attendanceAccess.canViewMyAttendance && attendanceAccess.canManageAttendance ? "xl:grid-cols-2" : ""}`}>
                    {attendanceAccess.canViewMyAttendance && (
                        <MyAttendanceCard user={user} effectiveRoleCode={attendanceAccess.effectiveRoleCode} />
                    )}
                    {attendanceAccess.canManageAttendance && (
                        <AttendanceManageCard user={user} access={attendanceAccess} />
                    )}
                </div>
            )}

            {preview && preview.key !== "attendance" && user?.roleCode === "SUPER_ADMIN" && (
                <div
                    className={`rounded-2xl border p-5 ${
                        theme
                            ? "border-blue-500/30 bg-slate-900/75 text-white"
                            : "border-red-200 bg-white text-slate-900 shadow-sm"
                    }`}
                >
                    <h2 className="text-lg font-bold">{preview.name} (Temporary Preview)</h2>
                    <p className={`mt-1 text-sm ${theme ? "text-slate-400" : "text-slate-500"}`}>
                        Previewing as {preview.previewRoleCode}. Scope: {preview.scope === "extra" ? `Extra (${preview.departmentName ?? "Department"})` : "Basic"}.
                    </p>
                </div>
            )}

            {user?.roleCode === "SUPER_ADMIN" ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {(stats?.cards || []).map((card, idx) => (
                        <div key={card.label} className="h-full">
                            <SparklineStatCard
                                label={card.label}
                                value={card.value}
                                subLabel={card.subLabel}
                                data={card.trend}
                                icon={cardIcons[idx % cardIcons.length]}
                                colorScheme={cardColors[idx % cardColors.length]}
                                loading={loading}
                                index={idx}
                                animationKey={range}
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-stretch">
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:auto-rows-fr xl:col-span-8">
                        {firstCard && (
                            <div className="h-full">
                                <SparklineStatCard
                                    key={firstCard.label}
                                    label={firstCard.label}
                                    value={firstCard.value}
                                    subLabel={firstCard.subLabel}
                                    data={firstCard.trend}
                                    icon={cardIcons[0]}
                                    colorScheme={cardColors[0]}
                                    loading={loading}
                                    index={0}
                                    animationKey={range}
                                />
                            </div>
                        )}

                        <div className="h-full">
                            <GrowthCard
                                title={growthCopy.title}
                                subtitle={growthCopy.subtitle}
                                itemsTitle={growthCopy.itemsTitle}
                                value={growth?.overall ?? 0}
                                change={growth?.change}
                                changeLabel={range === "week" ? "vs last week" : "vs last month"}
                                items={growth?.items ?? []}
                                loading={loading}
                                hasData={Boolean(growth)}
                                animationKey={range}
                            />
                        </div>

                        {remainingCards.map((card, idx) => {
                            const actualIndex = idx + 1;
                            return (
                                <div key={card.label} className="h-full">
                                    <SparklineStatCard
                                        label={card.label}
                                        value={card.value}
                                        subLabel={card.subLabel}
                                        data={card.trend}
                                        icon={cardIcons[actualIndex % cardIcons.length]}
                                        colorScheme={cardColors[actualIndex % cardColors.length]}
                                        loading={loading}
                                        index={actualIndex}
                                        animationKey={range}
                                    />
                                </div>
                            );
                        })}
                    </div>

                    <div className="xl:col-span-4 h-full">
                        <LevelCard state={STATIC_LEVEL} heading={growthCopy.levelHeading} />
                    </div>
                </div>
            )}

            {user?.roleCode === "SUPER_ADMIN" && (
                <section className="space-y-5 pt-2">
                    <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                            <h2 className={`text-xl font-semibold tracking-tight ${theme ? "text-white" : "text-gray-900"}`}>
                                AI Insights
                            </h2>
                            <p className={`text-xs ${theme ? "text-gray-400" : "text-gray-500"}`}>
                                Offline growth forecasts, level predictions, and at-risk alerts
                            </p>
                        </div>

                        {aiSectionIds.length > 1 && (
                            <div className={`flex flex-wrap gap-1 rounded-xl border p-1 ${theme ? "border-gray-700/80 bg-gray-800/70" : "border-gray-200 bg-white/80"}`}>
                                {aiSectionIds.slice(0, 6).map((id) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => setSelectedSectionId(id)}
                                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                            selectedSectionId === id
                                                ? theme
                                                    ? "bg-blue-600 text-white"
                                                    : "bg-[#9b001c] text-white"
                                                : theme
                                                    ? "text-gray-400 hover:text-gray-200"
                                                    : "text-gray-500 hover:text-gray-800"
                                        }`}
                                    >
                                        Sec {id}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
                        <div className="space-y-5 xl:col-span-5">
                            <AiStatusCard />
                            <AiInsightsPanel sectionIds={aiSectionIds} />
                        </div>
                        <div className="xl:col-span-4">
                            <LevelPredictionList sectionId={selectedSectionId} maxItems={8} />
                        </div>
                        <div className="xl:col-span-3">
                            <AtRiskList sectionId={selectedSectionId} maxItems={8} />
                        </div>
                    </div>
                </section>
            )}
        </div>
    );
}