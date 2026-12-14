import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { HiOutlineBellAlert } from "react-icons/hi2";
import { HiOutlineTrash, HiOutlineCheck } from "react-icons/hi";
import { useNotifications, type NotificationFilter } from "../../context/NotificationContext";
import type { NotificationItem } from "../../services/notificationService";
import { useTheme } from "../theme/ThemeContext";
import NotificationCard from "./NotificationCard";

export default function NotificationCenter() {
    const {
        closeCenter,
        markAllRead,
        removeNotification,
        clearAll,
        filteredNotifications,
        notifications,
        unreadCount,
        activeFilter,
        setActiveFilter,
    } = useNotifications();
    const { theme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const scrollRef = useRef<HTMLDivElement>(null);
    const shouldReduceMotion = useReducedMotion();
    const reduceMotion = shouldReduceMotion === true;
    const previousLocationRef = useRef(
        `${location.pathname}${location.search}${location.hash}`
    );

    useEffect(() => {
        const currentLocation = `${location.pathname}${location.search}${location.hash}`;
        if (previousLocationRef.current !== currentLocation) {
            previousLocationRef.current = currentLocation;
            closeCenter();
        }
    }, [closeCenter, location.hash, location.pathname, location.search]);

    const handleActivate = useCallback(
        (notification: NotificationItem) => {
            void removeNotification(notification.id);
            closeCenter();

            const targetLink = notification.link || (notification.type.toLowerCase() === "chat" ? "/dashboard/community" : null);

            if (!targetLink) {
                return;
            }

            if (/^https?:\/\//i.test(targetLink)) {
                window.location.assign(targetLink);
            } else {
                navigate(targetLink);
            }
        },
        [closeCenter, removeNotification, navigate]
    );

    const handleDismiss = useCallback(
        (id: string) => {
            void removeNotification(id);
        },
        [removeNotification]
    );

    const handleMarkAllRead = useCallback(() => {
        void markAllRead().catch(() => {});
    }, [markAllRead]);

    const handleClearAll = useCallback(() => {
        void clearAll().catch(() => {});
    }, [clearAll]);

    const chatCount = notifications.filter((n) => n.type.toLowerCase() === "chat" && !n.isRead).length;

    const tabs: { key: NotificationFilter; label: string; count?: number }[] = [
        { key: "active", label: "Active", count: unreadCount },
        { key: "chat", label: "Chat", count: chatCount },
        { key: "all", label: "All", count: notifications.length },
    ];

    const visibleCardCount = Math.min(filteredNotifications.length || 1, 6);
    const contentHeight = visibleCardCount * 76 + Math.max(0, visibleCardCount - 1) * 10;
    const maxContentHeight = Math.min(
        506,
        Math.max(180, window.innerHeight - 240)
    );

    return (
        <section
            className={`w-full rounded-[20px] border shadow-2xl backdrop-blur-md p-3.5 ${
                theme
                    ? "bg-slate-900/95 border-white/10 text-slate-100"
                    : "bg-white/95 border-slate-200 text-slate-800"
            }`}
        >
            <div className="mb-3 flex items-center justify-between gap-2 px-1 pt-1">
                <div className="flex items-center gap-2">
                    <h2 className={`text-sm font-bold tracking-tight ${theme ? "text-white" : "text-slate-900"}`}>
                        Notifications
                    </h2>
                    {unreadCount > 0 && (
                        <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                theme ? "bg-blue-500/20 text-blue-300 border border-blue-500/30" : "bg-red-50 text-red-700 border border-red-200"
                            }`}
                        >
                            {unreadCount} new
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1">
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={handleMarkAllRead}
                            title="Mark all as read"
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                                theme
                                    ? "text-blue-300 hover:bg-white/10"
                                    : "text-red-600 hover:bg-red-50"
                            }`}
                        >
                            <HiOutlineCheck size={13} />
                            Read all
                        </button>
                    )}
                    {notifications.length > 0 && (
                        <button
                            type="button"
                            onClick={handleClearAll}
                            title="Clear all notifications"
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                                theme
                                    ? "text-slate-400 hover:text-red-400 hover:bg-white/10"
                                    : "text-slate-500 hover:text-red-600 hover:bg-slate-100"
                            }`}
                        >
                            <HiOutlineTrash size={13} />
                            Clear
                        </button>
                    )}
                </div>
            </div>

            <div className="flex items-center gap-1 mb-2.5 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04]">
                {tabs.map((tab) => {
                    const isActive = activeFilter === tab.key;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setActiveFilter(tab.key)}
                            className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                                isActive
                                    ? theme
                                        ? "bg-blue-600 text-white shadow-sm"
                                        : "bg-red-600 text-white shadow-sm"
                                    : theme
                                    ? "text-slate-400 hover:text-white"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            <span>{tab.label}</span>
                            {tab.count !== undefined && tab.count > 0 && (
                                <span
                                    className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
                                        isActive
                                            ? "bg-white/20 text-white"
                                            : theme
                                            ? "bg-white/10 text-slate-300"
                                            : "bg-slate-200 text-slate-700"
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <div
                ref={scrollRef}
                className="no-scrollbar flex flex-col gap-2 overflow-y-auto overscroll-contain p-1"
                style={{
                    maxHeight: maxContentHeight,
                    height: Math.min(contentHeight, maxContentHeight),
                    boxSizing: "content-box",
                    scrollBehavior: "smooth",
                    scrollbarWidth: "none",
                }}
            >
                {filteredNotifications.length === 0 ? (
                    <div
                        className={`flex h-[150px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl text-center ${
                            theme ? "text-white" : "text-neutral-900"
                        }`}
                    >
                        <span
                            className={`flex h-10 w-10 items-center justify-center rounded-full ${
                                theme ? "bg-blue-500/15 text-blue-300" : "bg-red-500/10 text-red-500"
                            }`}
                        >
                            <HiOutlineBellAlert className="text-xl" />
                        </span>
                        <span className="text-xs font-bold">
                            {activeFilter === "chat"
                                ? "No chat messages"
                                : activeFilter === "active"
                                ? "All caught up"
                                : "No notifications"}
                        </span>
                        <span className={`text-[11px] ${theme ? "text-white/60" : "text-neutral-500"}`}>
                            {activeFilter === "active"
                                ? "Viewed notifications are automatically removed."
                                : "New updates will appear here."}
                        </span>
                    </div>
                ) : (
                    <AnimatePresence mode="popLayout">
                        {filteredNotifications.map((notification, index) => (
                            <motion.div
                                key={notification.id}
                                layout={!reduceMotion}
                                initial={{
                                    opacity: 0,
                                    y: reduceMotion ? 0 : index < 6 ? -10 : 8,
                                    scale: 0.98,
                                }}
                                animate={{
                                    opacity: 1,
                                    y: 0,
                                    scale: 1,
                                }}
                                exit={{
                                    opacity: 0,
                                    scale: 0.95,
                                    y: -8,
                                    transition: { duration: 0.15 },
                                }}
                                transition={
                                    reduceMotion
                                        ? { duration: 0.15 }
                                        : {
                                              type: "spring",
                                              stiffness: 380,
                                              damping: 28,
                                          }
                                }
                                className="shrink-0"
                            >
                                <NotificationCard
                                    notification={notification}
                                    unread={!notification.isRead}
                                    onActivate={handleActivate}
                                    onDismiss={handleDismiss}
                                />
                            </motion.div>
                        ))}
                    </AnimatePresence>
                )}
            </div>
        </section>
    );
}
