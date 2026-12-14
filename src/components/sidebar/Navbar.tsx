import { useState, useEffect, useCallback } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "../theme/ThemeContext";
import SidebarDropdown from "./SidebarGroup";
import {
    HiOutlineHome,
    HiOutlineLibrary,
    HiOutlineShieldCheck,
    HiOutlineAcademicCap,
    HiOutlineOfficeBuilding,
    HiOutlineChartBar,
    HiOutlineBookOpen,
    HiOutlineClipboardCheck,
    HiOutlineUserGroup,
    HiOutlineChatAlt2,
    HiOutlineArrowLeft,
    HiOutlineCog,
} from "react-icons/hi";
import { FiUsers, FiRefreshCw } from "react-icons/fi";
import { SiNginxproxymanager } from "react-icons/si";
import {
    LuActivity,
    LuCalendarCheck,
    LuClipboardCheck,
    LuLayers,
    LuLayoutDashboard,
    LuPuzzle,
    LuShield,
    LuShieldCheck,
    LuSlidersHorizontal,
    LuSparkles,
    LuTrendingUp,
    LuUserRoundPlus,
} from "react-icons/lu";
import type { AuthUser } from "../../Types/Role-create";
import { AiOutlineFileProtect } from "react-icons/ai";
import { toast } from "sonner";
import { departmentService } from "../../services/departmentService";
import { sectionService } from "../../services/sectionService";
import { groupService, type GroupData } from "../../services/groupService";
import { useSidebarView } from "../../context/SidebarViewContext";
import { useNotifications } from "../../context/NotificationContext";
import { useFunctionalityPreview } from "../../context/FunctionalityPreviewContext";
import { getAttendanceAccess, subscribeAttendanceUpdates } from "../../services/attendanceService";
import { functionalityManagerService } from "../../pages/FunctionalityManager/services/functionalityManagerService";
import { createPermissionChecker } from "./core/PermitionValidetor";
import {
    getDepartmentItems,
    getUserItems,
    getWebsiteItems,
    getSectionItems,
    getRoleItems,
    getLessonItems,
    getGroupItems,
    getStudentSectionItems,
    getAttendanceItems,
} from "./core/Pagedata";

interface NavbarProps {
    setSidebarOpen: (isOpen: boolean) => void;
    isMiniSidebar: boolean;
}

interface DepartmentData {
    departmentId: number;
    departmentName: string;
    departmentHeadId: number | null;
    departmentHeadName: string | null;
    description: string;
}

interface SectionData {
    sectionId: number;
    name: string;
    departmentId: number;
}

export default function Navbar({ setSidebarOpen, isMiniSidebar }: NavbarProps) {
    const { theme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const reduceMotion = useReducedMotion();

    // Inactive + hover style - identical for EVERY sidebar button
    const inactiveBtn = theme
        ? "text-white hover:bg-gray-800 hover:text-blue-200"
        : "text-gray-500 hover:bg-red-50 hover:text-red-600";

    // Active button style - same red gradient look as the Department dropdown
    const activeBtn = theme
        ? "text-white bg-linear-to-r from-blue-600 to-indigo-500 shadow-lg shadow-blue-900/40"
        : "text-white bg-linear-to-r from-[#e60023] to-[#ff7a8a] shadow-lg shadow-red-500/25";
    const [departments, setDepartment] = useState<DepartmentData[]>([]);
    const [sectionsByDept, setSectionsByDept] = useState<Record<number, SectionData[]>>({});
    const [sectionsLoading, setSectionsLoading] = useState<boolean>(false);

    const [refreshing, setRefreshing] = useState<boolean>(false);
    const {
        activeDepartmentId,
        setActiveDepartment,
        activeModule,
        setActiveModule,
    } = useSidebarView();

    const [myGroups, setMyGroups] = useState<GroupData[]>([]);
    const [groupsLoading, setGroupsLoading] = useState<boolean>(false);

    const [user, setUser] = useState<AuthUser | null>(null);
    const { hasPageUpdate, markPageChecked } = useNotifications();
    const { preview } = useFunctionalityPreview();
    const [, setAttendanceRevision] = useState(0);

    useEffect(() => {
        return subscribeAttendanceUpdates(() => setAttendanceRevision((v) => v + 1));
    }, []);

    useEffect(() => {
        if (!user || user.roleCode === "SUPER_ADMIN" || !user.departmentId) return;
        void functionalityManagerService
            .getFunctionalitiesByDepartment(Number(user.departmentId))
            .catch(() => undefined);
    }, [user]);

    useEffect(() => {
        markPageChecked(location.pathname);
    }, [location.pathname, markPageChecked]);

    const renderTick = (path: string) => {
        if (!hasPageUpdate(path)) return null;
        return (
            <span
                title="New update available"
                className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white dark:ring-slate-900 animate-pulse shrink-0"
            />
        );
    };

    useEffect(() => {
        const data = localStorage.getItem("user");
        if (data) {
            try {
                const parsed: AuthUser = JSON.parse(data);

                if (typeof parsed.permissions === "string") {
                    try {
                        parsed.permissions = JSON.parse(parsed.permissions);
                    } catch {
                        setUser(parsed);
                        return;
                    }
                }

                setUser(parsed);

                if (parsed?.suid) {
                    setGroupsLoading(true);
                    groupService.getGroupsByMember(parsed.suid)
                        .then((res) => {
                            if (res.success && Array.isArray(res.data)) setMyGroups(res.data);
                        })
                        .finally(() => setGroupsLoading(false));
                }
            } catch {
                setUser(null);
            }
        }
    }, []);

    const fetchDepartments = useCallback(async () => {
        try {
            const result = await departmentService.getAllDepartments();
            if (result.success) {
                const mapped = result.data.map((d: DepartmentData) => ({
                    departmentId: d.departmentId,
                    departmentName: d.departmentName,
                    departmentHeadId: d.departmentHeadId,
                    departmentHeadName: d.departmentHeadName,
                    description: d.description,
                }));
                setDepartment(mapped);
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Error fetching departments");
        }
    }, []);

    useEffect(() => {
        fetchDepartments();
    }, [fetchDepartments]);

    useEffect(() => {
        const fetchAllSections = async () => {
            if (departments.length === 0) return;
            try {
                setSectionsLoading(true);
                const results = await Promise.all(
                    departments.map((dept) => sectionService.getSectionsByDepartment(dept.departmentId))
                );

                const map: Record<number, SectionData[]> = {};
                departments.forEach((dept, idx) => {
                    const res = results[idx];
                    map[dept.departmentId] = res.success && Array.isArray(res.data) ? res.data : [];
                });
                setSectionsByDept(map);
            } catch (error) {
                toast.error(error instanceof Error ? error.message : "Error fetching sections");
            } finally {
                setSectionsLoading(false);
            }
        };
        fetchAllSections();
    }, [departments]);

    const handleRefresh = async () => {
        if (refreshing) return;
        setRefreshing(true);
        try {
            await fetchDepartments();
        } finally {
            setRefreshing(false);
        }
    };

    const hasAccess = createPermissionChecker(user);

    const departmentItems = getDepartmentItems(hasAccess);
    const userItems = getUserItems(hasAccess);
    const websiteItems = getWebsiteItems(hasAccess);
    const sectionItems = getSectionItems(hasAccess);
    const roleItems = getRoleItems(hasAccess);
    const lessonItems = getLessonItems(createPermissionChecker(user, true));
    const groupItems = getGroupItems(hasAccess);

    const isPermActive = location.pathname === "/dashboard/permissions/messages";
    const isProgressActive = location.pathname === "/dashboard/progress";
    const isMyLessonsActive = location.pathname === "/dashboard/lessons/my-lessons";
    const isCommunityActive = location.pathname === "/dashboard/community";
    const isMyAttendanceActive = location.pathname === "/dashboard/attendance/my";
    const attendanceAccess = getAttendanceAccess(user, preview);
    const attendanceItems = getAttendanceItems(
        attendanceAccess.canViewMyAttendance,
        attendanceAccess.canManageAttendance
    );

    const filteredDepartments = (user?.roleCode === "SUPER_ADMIN"
        ? departments
        : departments.filter((d) => d.departmentId === user?.departmentId)) || [];
    const isSuperAdmin = user?.roleCode === "SUPER_ADMIN";
    const hasFunctionalityAccess = isSuperAdmin || hasAccess("Functionality", "view") || hasAccess("Functionality", "create") || hasAccess("Functionality", "edit") || hasAccess("Functionality", "delete");
    const singleDepartment = filteredDepartments.length === 1 ? filteredDepartments[0] : null;
    const isFunctionalityManagerRoute = location.pathname.startsWith("/dashboard/functionality-manager");
    const isSettingsRoute = location.pathname.startsWith("/dashboard/settings") && !location.pathname.startsWith("/dashboard/settings/profile");

    const showSettingsBtn = isSuperAdmin || hasAccess("Settings", "view");
    const isSettingsActive = isSettingsRoute || activeModule === "settings";

    useEffect(() => {
        if (isFunctionalityManagerRoute && hasFunctionalityAccess) {
            if (activeModule !== "functionality-manager") {
                setActiveModule("functionality-manager");
            }
        } else if (isSettingsRoute && showSettingsBtn) {
            if (activeModule !== "settings") {
                setActiveModule("settings");
            }
        } else if (activeModule !== null && !isFunctionalityManagerRoute && !isSettingsRoute) {
            setActiveModule(null);
        }
    }, [activeModule, hasFunctionalityAccess, isFunctionalityManagerRoute, isSettingsRoute, showSettingsBtn, setActiveModule]);

    const isActive = location.pathname === "/dashboard";

    const showDashboardBtn = hasAccess("Dashboard", "view");
    const showPermissionsBtn = hasAccess("Permissions", "view");
    const showProgressBtn = hasAccess("Progress", "view");
    const showMyLessonsBtn = createPermissionChecker(user, true)("MyLessons", "view");
    const isStudent = user?.roleCode === "STUDENT";
    const showCommunityBtn = isSuperAdmin || (isStudent ? myGroups.length > 0 : (hasAccess("Community", "view") || myGroups.length > 0));

    if (hasFunctionalityAccess && (activeModule === "functionality-manager" || isFunctionalityManagerRoute)) {
        const managerBasePath = "/dashboard/functionality-manager";
        const primaryItems = [
            { id: "basic", name: "Basic", path: `${managerBasePath}/basic`, icon: <LuLayers className="text-xl" /> },
            { id: "extra", name: "Extra", path: `${managerBasePath}/extra`, icon: <LuSparkles className="text-xl" /> },
        ] as const;

        const managementItems = [
            { id: "role-permissions", name: "Permissions", path: `${managerBasePath}/management/permissions`, icon: <LuShieldCheck className="text-xl" />, matchPrefix: true },
            { id: "items", name: "Items", path: `${managerBasePath}/items`, icon: <LuPuzzle className="text-xl" /> },
            { id: "rubrics", name: "Rubrics", path: `${managerBasePath}/rubrics`, icon: <LuClipboardCheck className="text-xl" />, matchPrefix: true },
            { id: "levels", name: "Levels", path: `${managerBasePath}/levels`, icon: <LuTrendingUp className="text-xl" />, matchPrefix: true },
            { id: "item-permissions", name: "Item Permissions", path: `${managerBasePath}/permissions`, icon: <LuShield className="text-xl" />, matchPrefix: true },
            { id: "widgets", name: "Dashboard Widgets", path: `${managerBasePath}/widgets`, icon: <LuLayoutDashboard className="text-xl" />, matchPrefix: true },
            { id: "enrollment", name: "Enrollment", path: `${managerBasePath}/enrollment`, icon: <LuUserRoundPlus className="text-xl" />, matchPrefix: true },
        ];

        const isPrimaryItemActive = (id: "basic" | "extra", path: string) => {
            if (location.pathname === path || location.pathname.startsWith(`${path}/`)) {
                return true;
            }
            if (location.pathname.startsWith(`${managerBasePath}/functionalities`)) {
                const scopeParam = new URLSearchParams(location.search).get("scope");
                return id === "extra" ? scopeParam === "extra" : scopeParam !== "extra";
            }
            return false;
        };

        return (
            <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reduceMotion ? 0.12 : 0.18 }}
                className="w-full flex flex-col space-y-1.5"
            >
                <button
                    type="button"
                    onClick={() => {
                        setActiveModule(null);
                        navigate("/dashboard");
                        setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        isMiniSidebar ? "justify-center px-2" : ""
                    } ${inactiveBtn} ${theme ? "focus-visible:outline-blue-300" : "focus-visible:outline-red-600"}`}
                >
                    <span className={`transition-colors ${theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600"}`}>
                        <HiOutlineArrowLeft className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Back"}
                </button>

                {primaryItems.map((item) => {
                    const isItemActive = isPrimaryItemActive(item.id, item.path);

                    return (
                        <NavLink
                            key={item.id}
                            to={item.path}
                            onClick={() => setSidebarOpen(false)}
                            title={isMiniSidebar ? item.name : ""}
                            className={() => `w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group focus-visible:outline-2 focus-visible:outline-offset-2 ${
                                isMiniSidebar ? "justify-center px-2" : ""
                            } ${isItemActive ? activeBtn : inactiveBtn} ${
                                theme ? "focus-visible:outline-blue-300" : "focus-visible:outline-red-600"
                            }`}
                        >
                            <span className={`shrink-0 transition-colors ${
                                isItemActive
                                    ? "text-white"
                                    : theme
                                        ? "text-gray-300 group-hover:text-blue-200"
                                        : "text-gray-400 group-hover:text-red-600"
                            }`}>
                                {item.icon}
                            </span>
                            {!isMiniSidebar && <span className="flex-1 text-left">{item.name}</span>}
                        </NavLink>
                    );
                })}

                <SidebarDropdown
                    title="Management"
                    icon={<LuSlidersHorizontal className="text-xl" />}
                    items={managementItems}
                    setSidebarOpen={setSidebarOpen}
                    isMiniSidebar={isMiniSidebar}
                />
            </motion.div>
        );
    }

    if (showSettingsBtn && (activeModule === "settings" || isSettingsRoute)) {
        const settingsBasePath = "/dashboard/settings";
        const settingsItems = [
            { id: "system", name: "System & Analytics", path: `${settingsBasePath}/system`, icon: <LuActivity className="text-xl" /> },
            { id: "general", name: "General Settings", path: `${settingsBasePath}/general`, icon: <LuSlidersHorizontal className="text-xl" /> },
            { id: "security", name: "Security & Access", path: `${settingsBasePath}/security`, icon: <LuShieldCheck className="text-xl" /> },
        ] as const;

        const isSettingsItemActive = (path: string) => {
            return location.pathname === path || (path !== settingsBasePath && location.pathname.startsWith(`${path}/`));
        };

        return (
            <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reduceMotion ? 0.12 : 0.18 }}
                className="w-full flex flex-col space-y-1.5"
            >
                <button
                    type="button"
                    onClick={() => {
                        setActiveModule(null);
                        navigate("/dashboard");
                        setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        isMiniSidebar ? "justify-center px-2" : ""
                    } ${inactiveBtn} ${theme ? "focus-visible:outline-blue-300" : "focus-visible:outline-red-600"}`}
                >
                    <span className={`transition-colors ${theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600"}`}>
                        <HiOutlineArrowLeft className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Back"}
                </button>

                {settingsItems.map((item) => {
                    const isItemActive = isSettingsItemActive(item.path);

                    return (
                        <NavLink
                            key={item.id}
                            to={item.path}
                            onClick={() => setSidebarOpen(false)}
                            title={isMiniSidebar ? item.name : ""}
                            className={() => `w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group focus-visible:outline-2 focus-visible:outline-offset-2 ${
                                isMiniSidebar ? "justify-center px-2" : ""
                            } ${isItemActive ? activeBtn : inactiveBtn} ${
                                theme ? "focus-visible:outline-blue-300" : "focus-visible:outline-red-600"
                            }`}
                        >
                            <span className={`shrink-0 transition-colors ${
                                isItemActive
                                    ? "text-white"
                                    : theme
                                        ? "text-gray-300 group-hover:text-blue-200"
                                        : "text-gray-400 group-hover:text-red-600"
                            }`}>
                                {item.icon}
                            </span>
                            {!isMiniSidebar && <span className="flex-1 text-left">{item.name}</span>}
                        </NavLink>
                    );
                })}
            </motion.div>
        );
    }

    if (isSuperAdmin && activeDepartmentId !== null) {
        const activeDept = filteredDepartments.find((dept) => dept.departmentId === activeDepartmentId);
        const activeSections = sectionsByDept[activeDepartmentId] || [];

        return (
            <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reduceMotion ? 0.12 : 0.18 }}
                className="w-full flex flex-col space-y-1.5"
            >
                <button
                    type="button"
                    onClick={() => setActiveDepartment(null, null)}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer ${isMiniSidebar ? "justify-center px-2" : ""
                        } ${inactiveBtn}`}
                >
                    <span className={`transition-colors ${theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600"}`}>
                        <HiOutlineArrowLeft className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Back"}
                </button>

                {sectionsLoading && !isMiniSidebar && (
                    <p className={`text-xs px-4 ${theme ? "text-gray-600" : "text-neutral-400"}`}>Loading sections...</p>
                )}

                {!sectionsLoading && !activeDept && !isMiniSidebar && (
                    <div className={`px-4 py-2.5 rounded-xl text-xs italic ${theme ? "text-gray-600 bg-gray-900/50" : "text-neutral-400 bg-neutral-50"}`}>
                        No department selected
                    </div>
                )}

                {!sectionsLoading && activeDept && activeSections.length === 0 && !isMiniSidebar && (
                    <div className={`px-4 py-2.5 rounded-xl text-xs italic ${theme ? "text-gray-600 bg-gray-900/50" : "text-neutral-400 bg-neutral-50"}`}>
                        {`${activeDept.departmentName}: No sections created yet`}
                    </div>
                )}

                {!sectionsLoading && activeDept && activeSections.map((section) => {
                    const studentItems = getStudentSectionItems(hasAccess, activeDept.departmentId, section.sectionId);

                    if (studentItems.length === 0) {
                        return null;
                    }

                    return (
                        <SidebarDropdown
                            key={section.sectionId}
                            title={section.name}
                            icon={<HiOutlineOfficeBuilding className="text-xl" />}
                            items={studentItems}
                            setSidebarOpen={setSidebarOpen}
                            isMiniSidebar={isMiniSidebar}
                        />
                    );
                })}
            </motion.div>
        );
    }

    return (
        <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.18 }}
            className="w-full flex flex-col space-y-1.5"
        >

            {showDashboardBtn && (
                <button
                    onClick={() => { navigate("/dashboard"); setSidebarOpen(false); }}
                    title={isMiniSidebar ? "Dashboard" : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer 
                        ${isMiniSidebar ? "justify-center px-2" : ""}
                        ${isActive
                            ? activeBtn
                            : inactiveBtn
                        }`}
                >
                    <span className={`transition-colors ${isActive ? "text-white" : (theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600")}`}>
                        <HiOutlineHome className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Dashboard"}
                    {renderTick("/dashboard")}
                </button>
            )}

            {showPermissionsBtn && (
                <button
                    onClick={() => { navigate("/dashboard/permissions/messages"); setSidebarOpen(false); }}
                    title={isMiniSidebar ? "Permissions" : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer relative 
                        ${isMiniSidebar ? "justify-center px-2" : ""}
                        ${isPermActive
                            ? activeBtn
                            : inactiveBtn
                        }`}
                >
                    <span className={`transition-colors ${isPermActive ? "text-white" : (theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600")}`}>
                        <AiOutlineFileProtect className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Permissions"}
                    {renderTick("/dashboard/permissions")}
                </button>
            )}

            {showProgressBtn && (
                <button
                    onClick={() => { navigate("/dashboard/progress"); setSidebarOpen(false); }}
                    title={isMiniSidebar ? "Progress" : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer relative 
                        ${isMiniSidebar ? "justify-center px-2" : ""}
                        ${isProgressActive
                            ? activeBtn
                            : inactiveBtn
                        }`}
                >
                    <span className={`transition-colors ${isProgressActive ? "text-white" : (theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600")}`}>
                        <HiOutlineChartBar className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Progress"}
                    {renderTick("/dashboard/progress")}
                </button>
            )}

            {showMyLessonsBtn && (
                <button
                    onClick={() => { navigate("/dashboard/lessons/my-lessons"); setSidebarOpen(false); }}
                    title={isMiniSidebar ? "My Lessons" : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer relative 
                        ${isMiniSidebar ? "justify-center px-2" : ""}
                        ${isMyLessonsActive
                            ? activeBtn
                            : inactiveBtn
                        }`}
                >
                    <span className={`transition-colors ${isMyLessonsActive ? "text-white" : (theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600")}`}>
                        <HiOutlineClipboardCheck className="text-xl" />
                    </span>
                    {!isMiniSidebar && "My Lessons"}
                    {renderTick("/dashboard/lessons/my-lessons")}
                </button>
            )}

            {attendanceItems.length > 1 ? (
                <SidebarDropdown
                    title="Attendance"
                    icon={<LuCalendarCheck className="text-xl" />}
                    items={attendanceItems}
                    setSidebarOpen={setSidebarOpen}
                    isMiniSidebar={isMiniSidebar}
                    defaultOpen
                />
            ) : attendanceItems.length === 1 ? (
                <button
                    onClick={() => { navigate(attendanceItems[0].path); setSidebarOpen(false); }}
                    title={isMiniSidebar ? attendanceItems[0].name : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer relative 
                        ${isMiniSidebar ? "justify-center px-2" : ""}
                        ${isMyAttendanceActive
                            ? activeBtn
                            : inactiveBtn
                        }`}
                >
                    <span className={`transition-colors ${isMyAttendanceActive ? "text-white" : (theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600")}`}>
                        <LuCalendarCheck className="text-xl" />
                    </span>
                    {!isMiniSidebar && attendanceItems[0].name}
                </button>
            ) : null}

            {preview && preview.key !== "attendance" && isSuperAdmin && (
                <button
                    onClick={() => { navigate("/dashboard"); setSidebarOpen(false); }}
                    title={isMiniSidebar ? preview.name : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer relative 
                        ${isMiniSidebar ? "justify-center px-2" : ""} ${inactiveBtn}`}
                >
                    <span className={`transition-colors ${theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600"}`}>
                        <LuPuzzle className="text-xl" />
                    </span>
                    {!isMiniSidebar && <span className="truncate">{preview.name}</span>}
                </button>
            )}

            {/* Gurukul Community (groups + chat) */}
            {showCommunityBtn && (
                <button
                    onClick={() => { navigate("/dashboard/community"); setSidebarOpen(false); }}
                    title={isMiniSidebar ? "Gurukul Community" : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer relative 
                        ${isMiniSidebar ? "justify-center px-2" : ""}
                        ${isCommunityActive
                            ? activeBtn
                            : inactiveBtn
                        }`}
                >
                    <span className={`transition-colors ${isCommunityActive ? "text-white" : (theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600")}`}>
                        <HiOutlineChatAlt2 className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Gurukul Community"}
                    {renderTick("/dashboard/community")}
                </button>
            )}

            {showSettingsBtn && (
                <button
                    onClick={() => {
                        setActiveModule("settings");
                        navigate("/dashboard/settings/system");
                        setSidebarOpen(false);
                    }}
                    title={isMiniSidebar ? "Settings" : ""}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer relative 
                        ${isMiniSidebar ? "justify-center px-2" : ""}
                        ${isSettingsActive
                            ? activeBtn
                            : inactiveBtn
                        }`}
                >
                    <span className={`transition-colors ${isSettingsActive ? "text-white" : (theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600")}`}>
                        <HiOutlineCog className="text-xl" />
                    </span>
                    {!isMiniSidebar && "Settings"}
                    {renderTick("/dashboard/settings")}
                </button>
            )}

            {groupsLoading && !isMiniSidebar && (
                <p className={`text-xs px-4 ${theme ? "text-gray-600" : "text-neutral-400"}`}>Loading groups...</p>
            )}

            {departmentItems.length > 0 && (
                <SidebarDropdown title="Department" icon={<HiOutlineLibrary className="text-xl" />} items={departmentItems} setSidebarOpen={setSidebarOpen} isMiniSidebar={isMiniSidebar} />
            )}

            {userItems.length > 0 && (
                <SidebarDropdown title="Users" icon={<FiUsers className="text-xl" />} items={userItems} setSidebarOpen={setSidebarOpen} isMiniSidebar={isMiniSidebar} />
            )}

            {lessonItems.length > 0 && (
                <SidebarDropdown title="Lesson Management" icon={<HiOutlineBookOpen className="text-xl" />} items={lessonItems} setSidebarOpen={setSidebarOpen} isMiniSidebar={isMiniSidebar} />
            )}

            {groupItems.length > 0 && (
                <SidebarDropdown title="Group Management" icon={<HiOutlineUserGroup className="text-xl" />} items={groupItems} setSidebarOpen={setSidebarOpen} isMiniSidebar={isMiniSidebar} />
            )}

            {websiteItems.length > 0 && (
                <SidebarDropdown title="Overview Manage" icon={<SiNginxproxymanager className="text-xl" />} items={websiteItems} setSidebarOpen={setSidebarOpen} isMiniSidebar={isMiniSidebar} />
            )}

            {sectionItems.length > 0 && (
                <SidebarDropdown title="Section Management" icon={<HiOutlineOfficeBuilding className="text-xl" />} items={sectionItems} setSidebarOpen={setSidebarOpen} isMiniSidebar={isMiniSidebar} />
            )}

            {roleItems.length > 0 && (
                <SidebarDropdown title="Roles & Permissions" icon={<HiOutlineShieldCheck className="text-xl" />} items={roleItems} setSidebarOpen={setSidebarOpen} isMiniSidebar={isMiniSidebar} />
            )}

            <div className="flex items-center justify-between my-4 px-1">
                {!isMiniSidebar && (
                    <h1 className={`text-sm font-normal ${theme ? "text-gray-400" : "text-gray-600"}`}>
                        Departments Pipeline
                    </h1>
                )}
                <button
                    onClick={handleRefresh}
                    disabled={refreshing}
                    title="Refresh departments"
                    className={`flex items-center justify-center w-7 h-7 rounded-lg shrink-0 transition-colors disabled:opacity-50 ${theme ? "text-gray-400 hover:bg-gray-800 hover:text-blue-300" : "text-gray-400 hover:bg-gray-100 hover:text-[#9b001c]"
                        } ${isMiniSidebar ? "mx-auto" : ""}`}
                >
                    <FiRefreshCw className={`text-sm ${refreshing ? "animate-spin" : ""}`} />
                </button>
            </div>

            {isSuperAdmin ? (
                filteredDepartments.map((dept) => {
                    const sections = sectionsByDept[dept.departmentId] || [];
                    const hasSections = sections.length > 0;

                    if (!hasSections) {
                        return (
                            <div
                                key={dept.departmentId}
                                className={`px-4 py-2.5 rounded-xl text-xs italic ${theme ? "text-gray-600 bg-gray-900/50" : "text-neutral-400 bg-neutral-50"}`}
                            >
                                {!isMiniSidebar && `${dept.departmentName}: No sections created yet`}
                            </div>
                        );
                    }

                    return (
                        <button
                            key={dept.departmentId}
                            type="button"
                            onClick={() => setActiveDepartment(dept.departmentId, dept.departmentName)}
                            className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-semibold text-[15px] transition-all duration-200 group cursor-pointer ${isMiniSidebar ? "justify-center px-2" : ""
                                } ${inactiveBtn}`}
                        >
                            <span className={`transition-colors ${theme ? "text-gray-300 group-hover:text-blue-200" : "text-gray-400 group-hover:text-red-600"}`}>
                                <HiOutlineAcademicCap className="text-xl" />
                            </span>
                            {!isMiniSidebar && <span className="truncate">{dept.departmentName}</span>}
                        </button>
                    );
                })
            ) : (
                (singleDepartment ? (sectionsByDept[singleDepartment.departmentId] || [])
                    .filter((section) => {
                        if (user?.roleCode === "SECHEAD101" && user?.sectionId) {
                            return Number(section.sectionId) === Number(user.sectionId);
                        }
                        return true;
                    })
                    .map((section) => {
                    const studentItems = getStudentSectionItems(hasAccess, singleDepartment.departmentId, section.sectionId);

                    if (studentItems.length === 0) {
                        return null;
                    }

                    return (
                        <SidebarDropdown
                            key={section.sectionId}
                            title={section.name}
                            icon={<HiOutlineOfficeBuilding className="text-xl" />}
                            items={studentItems}
                            setSidebarOpen={setSidebarOpen}
                            isMiniSidebar={isMiniSidebar}
                        />
                    );
                }) : null)
            )}

            {sectionsLoading && !isMiniSidebar && (
                <p className={`text-xs px-4 ${theme ? "text-gray-600" : "text-neutral-400"}`}>Loading sections...</p>
            )}
        </motion.div>
    );
}