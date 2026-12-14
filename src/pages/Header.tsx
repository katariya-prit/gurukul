import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { HiOutlineMenuAlt2, HiOutlineBell } from "react-icons/hi";
import { useTheme } from "../components/theme/ThemeContext";
import ThemeToggle from "../components/theme/ThemeToggle";
import EventCalendarContent from "../components/Event-Calendar/Event-Calendar";
import MorphPopover from "../components/overlay/MorphPopover";
import { getMonthEvents } from "../components/Event-Calendar/event-generator";
import ProfilePopup, { type ProfileUser } from "../components/Profile-Popup/Profile-Popup";
import { CgAlbum } from "react-icons/cg";
import Application from "../components/applocation/Application";
import type { AuthUser } from "../Types/Role-create";
import { useSidebarView } from "../context/SidebarViewContext";
import { useNotifications } from "../context/NotificationContext";
import NotificationCenter from "../components/notifications/NotificationCenter";

interface HeaderProps {
    toggleSidebar: () => void;
}

export default function Header({ toggleSidebar }: HeaderProps) {
    const { theme } = useTheme();
    const {
        isCenterOpen,
        setBellAnchor,
        openCenter,
        closeCenter,
        unreadCount,
    } = useNotifications();
    const navigate = useNavigate();
    const location = useLocation();
    const isCommunity = location.pathname.startsWith("/dashboard/community");
    const { activeDepartmentName, activeModule, setActiveDepartment } = useSidebarView();
    const [user] = useState<AuthUser | null>(() => {
        const data = localStorage.getItem("user");
        if (!data) {
            return null;
        }

        try {
            const parsed: unknown = JSON.parse(data);
            return typeof parsed === "object" && parsed !== null ? (parsed as AuthUser) : null;
        } catch (error: unknown) {
            console.error("Error parsing user data:", error);
            return null;
        }
    });
    const [applicationData, setApplicationData] = useState(false);
    const [isEventCalendarOpen, setIsEventCalendarOpen] = useState<boolean>(false);
    const applicationTriggerRef = useRef<HTMLButtonElement>(null);
    const profileUser: ProfileUser = {
        suid: user?.id ? String(user.id) : "-",
        fullName: user?.username ?? "Admin",
        username: user?.username ?? "-",
        joinedDate: "-",
        birthDate: "-",
        roleLabel: user?.roleName ?? user?.roleCode ?? "USER",
    };
    const userDepartmentName = user?.departmentName ?? user?.department_name ?? null;
    const headerTitle = activeModule === "functionality-manager" || location.pathname.startsWith("/dashboard/functionality-manager")
        ? "Functionality Manager"
        : location.pathname.startsWith("/dashboard/attendance")
            ? "Attendance"
            : activeDepartmentName || (user && user.roleCode !== "SUPER_ADMIN" ? userDepartmentName || "GURUKUL" : "GURUKUL");
    const handleLogout = () => {
        setActiveDepartment(null, null);
        localStorage.removeItem("user");
        sessionStorage.removeItem("fm_active_preview");
        navigate("/login");
    };

    const currentDate = new Date();
    const dayNumber = currentDate.getDate().toString().padStart(2, '0');
    const monthShort = currentDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();
    const yearStr = currentDate.getFullYear();
    const monthStr = String(currentDate.getMonth() + 1).padStart(2, '0');
    const dateStr = String(currentDate.getDate()).padStart(2, '0');
    const todayStr = `${yearStr}-${monthStr}-${dateStr}`;
    const todayEvent = getMonthEvents(currentDate.getFullYear(), currentDate.getMonth())[todayStr];

    const calendarTriggerClass = `group relative flex h-8.5 sm:h-9.5 cursor-pointer items-center justify-center border px-2 sm:px-3.5 rounded-xl shadow-sm transition-colors duration-200 ${theme
        ? "bg-slate-800/90 border-slate-700/80 hover:border-slate-500 hover:bg-slate-800"
        : "bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-white"
        }`;

    const calendarPanelClass = `border shadow-2xl ${theme
        ? "bg-slate-900 border-white/10 text-slate-100"
        : "bg-white border-slate-200 text-slate-800"
        }`;

    const notificationTriggerClass = `${isCommunity ? "max-md:h-11 max-md:w-11 max-md:p-0 max-md:flex max-md:items-center max-md:justify-center " : "p-2 sm:p-2.5 "}duration-200 cursor-pointer rounded-xl border-l transition-colors relative shadow-sm ${theme
        ? "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-blue-200"
        : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-white hover:text-red-500"
        }`;

    const notificationPanelClass = ``;
    const notificationAriaLabel =
        unreadCount > 0
            ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
            : "Notifications";

    const handleCalendarOpenChange = (open: boolean) => {
        setIsEventCalendarOpen(open);
        if (open) {
            if (isCenterOpen) closeCenter();
            if (applicationData) setApplicationData(false);
        }
    };

    const handleNotificationOpenChange = (open: boolean) => {
        if (open) {
            openCenter();
            setIsEventCalendarOpen(false);
            if (applicationData) setApplicationData(false);
        } else {
            closeCenter();
        }
    };

    return (
        <header className={`h-16 sm:h-18 border-b flex items-center justify-between px-3 sm:px-6 sticky top-0 z-20 shadow-sm transition-colors duration-200 ${theme ? "bg-[#0f172a] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-800"
            }`}>
            <Application
                open={applicationData}
                onClose={() => setApplicationData(false)}
                triggerRef={applicationTriggerRef}
            />
            <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
                <button
                    onClick={toggleSidebar}
                    aria-label="Open navigation menu"
                    className={`flex h-11 w-11 items-center justify-center rounded-lg md:hidden transition-colors cursor-pointer shrink-0 ${theme ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                >
                    <HiOutlineMenuAlt2 className="text-xl sm:text-2xl" />
                </button>

                <h1 className={`${isCommunity ? "text-sm md:text-2xl" : "text-base sm:text-2xl"} font-black tracking-wide truncate min-w-0 flex-1 ${theme ? "text-white" : "text-slate-800"
                    }`}>
                    {isCommunity ? (
                        <>
                            <span className="md:hidden">Gurukul Community</span>
                            <span className="hidden md:inline">{headerTitle}</span>
                        </>
                    ) : headerTitle}
                </h1>
            </div>
            <div className="flex items-center gap-1.5 xs:gap-2 sm:gap-4 md:gap-5 h-full shrink-0">
                <div className={`${isCommunity ? "hidden md:flex" : "hidden min-[400px]:flex"} items-center`}>
                    <MorphPopover
                        id="calendar"
                        isOpen={isEventCalendarOpen}
                        onOpenChange={handleCalendarOpenChange}
                        ariaLabel="Event calendar"
                        triggerTitle="Calendar"
                        triggerClassName={calendarTriggerClass}
                        panelClassName={calendarPanelClass}
                        closedRadius={10}
                        openRadius={24}
                        panelWidth={380}
                        renderTrigger={() => (
                            <span className="relative flex items-center justify-center">
                                <HiOutlineBell className="text-[19px] sm:text-[21px]" />
                                {unreadCount > 0 && (
                                    <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center pointer-events-none">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-80" />
                                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-800 bg-red-600 shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
                                    </span>
                                )}
                            </span>
                        )}
                    >
                        <EventCalendarContent />
                    </MorphPopover>
                </div>
                <div className="relative flex items-center">
                    <button
                        ref={applicationTriggerRef}
                        onClick={() => {
                            setApplicationData(prev => !prev);
                            if (isEventCalendarOpen) setIsEventCalendarOpen(false);
                            if (isCenterOpen) closeCenter();
                        }}
                        className={`${isCommunity ? "max-md:hidden " : ""}p-2 sm:p-2.5 duration-200 cursor-pointer border-r rounded-xl transition-colors relative shadow-sm ${theme
                            ? "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-blue-200"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-white hover:text-red-500"
                            }`}
                        title="Application"
                    >
                        <CgAlbum className="text-[18px] sm:text-[20px]" />
                    </button>
                    <div ref={setBellAnchor} className="relative flex items-center">
                        <MorphPopover
                            id="notifications"
                            isOpen={isCenterOpen}
                            onOpenChange={handleNotificationOpenChange}
                            ariaLabel={notificationAriaLabel}
                            triggerTitle="Notifications"
                            triggerClassName={notificationTriggerClass}
                            panelClassName={notificationPanelClass}
                            closedRadius={10}
                            openRadius={20}
                            panelWidth={360}
                            renderTrigger={() => (
                                <>
                                    <HiOutlineBell className="text-[18px] sm:text-[20px]" />
                                    {unreadCount > 0 && (
                                        <span aria-hidden="true" className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center">
                                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-50" />
                                            <span className="relative inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-white bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                                                {unreadCount > 99 ? "99+" : unreadCount}
                                            </span>
                                        </span>
                                    )}
                                </>
                            )}
                        >
                            <NotificationCenter />
                        </MorphPopover>
                    </div>
                </div>
                <div className={isCommunity ? "max-md:hidden" : ""}>
                    <ThemeToggle />
                </div>
                <div className={`h-7 w-px hidden sm:block ${theme ? "bg-slate-700" : "bg-slate-200"}`} />
                <div className={isCommunity ? "max-md:hidden" : ""}>
                    <ProfilePopup
                        user={profileUser}
                        onLogout={handleLogout}
                        profilePath="/dashboard/profile"
                        settingsPath="/dashboard/settings/profile"
                    />
                </div>
            </div>
        </header>
    );
}