import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import {
    getNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    deleteNotification,
    clearAllNotifications,
    playNotificationChime,
    type NotificationItem,
} from "../services/notificationService";
import { useNotificationStream } from "../hooks/useNotificationStream";

export type NotificationFilter = "active" | "all" | "chat" | "updates";

interface NotificationContextValue {
    notifications: NotificationItem[];
    filteredNotifications: NotificationItem[];
    unreadCount: number;
    isLoading: boolean;
    latestToast: NotificationItem | null;
    isCenterOpen: boolean;
    bellAnchor: HTMLElement | null;
    activeFilter: NotificationFilter;
    setActiveFilter: (filter: NotificationFilter) => void;
    setBellAnchor: (element: HTMLElement | null) => void;
    markRead: (id: string) => Promise<void>;
    removeNotification: (id: string) => Promise<void>;
    markAllRead: () => Promise<void>;
    clearAll: () => Promise<void>;
    dismissToast: (id: string) => void;
    refresh: () => Promise<void>;
    openCenter: () => void;
    closeCenter: () => void;
    toggleCenter: () => void;
    hasPageUpdate: (path: string) => boolean;
    markPageChecked: (path: string) => void;
    playChime: () => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

function getStoredUserId(): string | undefined {
    try {
        const storedUser = localStorage.getItem("user");
        if (!storedUser) {
            return undefined;
        }

        const user = JSON.parse(storedUser);
        const id = user.suid ?? user.id ?? user.userId;
        if (id !== undefined && id !== null) {
            return String(id);
        }
    } catch {
        return undefined;
    }

    return undefined;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
    const [userId, setUserId] = useState(getStoredUserId);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [latestToast, setLatestToast] = useState<NotificationItem | null>(null);
    const [isCenterOpen, setIsCenterOpen] = useState(false);
    const [bellAnchor, setBellAnchor] = useState<HTMLElement | null>(null);
    const [activeFilter, setActiveFilter] = useState<NotificationFilter>("active");

    const notificationsRef = useRef<NotificationItem[]>([]);
    const liveIdsRef = useRef(new Set<string>());
    const isCenterOpenRef = useRef(false);
    const unreadCountRef = useRef(0);

    useEffect(() => {
        const syncUser = () => {
            const current = getStoredUserId();
            if (current !== userId) {
                setUserId(current);
            }
        };
        window.addEventListener("storage", syncUser);
        const timer = setInterval(syncUser, 3000);
        return () => {
            window.removeEventListener("storage", syncUser);
            clearInterval(timer);
        };
    }, [userId]);

    const updateNotifications = useCallback(
        (
            update: (items: NotificationItem[]) => NotificationItem[],
            unreadCountOverride?: number
        ) => {
            const nextNotifications = update(notificationsRef.current);
            const nextUnreadCount =
                unreadCountOverride ?? nextNotifications.filter((item) => !item.isRead).length;
            notificationsRef.current = nextNotifications;
            setNotifications(nextNotifications);
            unreadCountRef.current = nextUnreadCount;
            setUnreadCount(nextUnreadCount);
        },
        []
    );

    const refresh = useCallback(async () => {
        if (!userId) {
            updateNotifications(() => []);
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        try {
            const fetched = await getNotifications();
            const fetchedIds = new Set(fetched.notifications.map(({ id }) => id));
            const recentLiveNotifications = notificationsRef.current.filter(
                (item) => liveIdsRef.current.has(item.id) && !fetchedIds.has(item.id)
            );
            updateNotifications(
                () => [...recentLiveNotifications, ...fetched.notifications],
                fetched.unreadCount
            );
        } finally {
            setIsLoading(false);
        }
    }, [updateNotifications, userId]);

    const handleIncomingNotification = useCallback(
        (notification: NotificationItem) => {
            if (notificationsRef.current.some(({ id }) => id === notification.id)) {
                return;
            }

            playNotificationChime();
            liveIdsRef.current.add(notification.id);
            updateNotifications(
                (current) => [notification, ...current],
                unreadCountRef.current + (notification.isRead ? 0 : 1)
            );
            if (!isCenterOpenRef.current) {
                setLatestToast(notification);
            }
        },
        [updateNotifications]
    );

    useNotificationStream(userId, handleIncomingNotification);

    useEffect(() => {
        const loadNotifications = () => {
            void refresh().catch(() => {});
        };

        loadNotifications();
        if (!userId) {
            return;
        }

        const timer = window.setInterval(loadNotifications, 30_000);
        window.addEventListener("focus", loadNotifications);

        return () => {
            window.clearInterval(timer);
            window.removeEventListener("focus", loadNotifications);
        };
    }, [refresh, userId]);

    const markRead = useCallback(
        async (id: string) => {
            const previousNotification = notificationsRef.current.find((item) => item.id === id);
            if (!previousNotification || previousNotification.isRead) {
                return;
            }
            const previousUnreadCount = unreadCountRef.current;

            updateNotifications((current) =>
                current.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
                Math.max(0, previousUnreadCount - 1)
            );

            try {
                await markNotificationRead(id);
            } catch (error: unknown) {
                updateNotifications((current) =>
                    current.map((item) =>
                        item.id === id ? { ...item, isRead: previousNotification.isRead } : item
                    ),
                    previousUnreadCount
                );
                throw error;
            }
        },
        [updateNotifications]
    );

    const removeNotification = useCallback(
        async (id: string) => {
            const target = notificationsRef.current.find((item) => item.id === id);
            const wasUnread = target && !target.isRead;
            const previousUnreadCount = unreadCountRef.current;

            updateNotifications(
                (current) => current.filter((item) => item.id !== id),
                wasUnread ? Math.max(0, previousUnreadCount - 1) : previousUnreadCount
            );

            try {
                await deleteNotification(id);
            } catch {}
        },
        [updateNotifications]
    );

    const markAllRead = useCallback(async () => {
        const unreadIds = new Set(
            notificationsRef.current.filter((item) => !item.isRead).map(({ id }) => id)
        );
        if (unreadCountRef.current === 0) {
            return;
        }

        const previousUnreadCount = unreadCountRef.current;
        updateNotifications((current) =>
            current.map((item) =>
                unreadIds.has(item.id) ? { ...item, isRead: true } : item
            ),
            0
        );

        try {
            await markAllNotificationsRead();
        } catch (error: unknown) {
            updateNotifications((current) =>
                current.map((item) =>
                    unreadIds.has(item.id) ? { ...item, isRead: false } : item
                ),
                previousUnreadCount
            );
            throw error;
        }
    }, [updateNotifications]);

    const clearAll = useCallback(async () => {
        updateNotifications(() => [], 0);
        try {
            await clearAllNotifications();
        } catch {}
    }, [updateNotifications]);

    const dismissToast = useCallback((id: string) => {
        setLatestToast((current) => (current?.id === id ? null : current));
    }, []);

    const openCenter = useCallback(() => {
        isCenterOpenRef.current = true;
        setIsCenterOpen(true);
        setLatestToast(null);
        void refresh().catch(() => {});
    }, [refresh]);

    const closeCenter = useCallback(() => {
        isCenterOpenRef.current = false;
        setIsCenterOpen(false);
        bellAnchor?.focus();
    }, [bellAnchor]);

    const toggleCenter = useCallback(() => {
        if (isCenterOpenRef.current) {
            closeCenter();
        } else {
            openCenter();
        }
    }, [closeCenter, openCenter]);

    const [checkedPages, setCheckedPages] = useState<Record<string, number>>(() => {
        try {
            return JSON.parse(localStorage.getItem("gurukul_checked_pages") || "{}");
        } catch {
            return {};
        }
    });

    const markPageChecked = useCallback(
        (path: string) => {
            if (!path) return;
            const cleanPath = path.toLowerCase();
            setCheckedPages((prev) => {
                const next = { ...prev, [cleanPath]: Date.now() };
                try {
                    localStorage.setItem("gurukul_checked_pages", JSON.stringify(next));
                } catch {}
                return next;
            });

            const matching = notificationsRef.current.filter(
                (n) => !n.isRead && n.link && cleanPath.startsWith(n.link.toLowerCase())
            );
            matching.forEach((m) => {
                void removeNotification(m.id);
            });
        },
        [removeNotification]
    );

    const hasPageUpdate = useCallback(
        (path: string): boolean => {
            if (!path) return false;
            const cleanPath = path.toLowerCase();
            const lastChecked = checkedPages[cleanPath] || 0;

            return notifications.some((n) => {
                if (n.isRead) return false;
                const notifTime = n.createdAt ? new Date(n.createdAt).getTime() : Date.now();
                if (notifTime <= lastChecked) return false;

                if (n.link && (cleanPath.startsWith(n.link.toLowerCase()) || n.link.toLowerCase().startsWith(cleanPath))) {
                    return true;
                }
                if (cleanPath.includes("community") && (n.type === "chat" || (n.link && n.link.includes("community")))) {
                    return true;
                }
                if (cleanPath.includes("lessons") && (n.type === "lesson" || n.type === "submission")) {
                    return true;
                }
                if (cleanPath.includes("progress") && n.type === "progress") {
                    return true;
                }
                return false;
            });
        },
        [notifications, checkedPages]
    );

    const filteredNotifications = useMemo(() => {
        switch (activeFilter) {
            case "active":
                return notifications.filter((n) => !n.isRead);
            case "chat":
                return notifications.filter((n) => n.type.toLowerCase() === "chat");
            case "updates":
                return notifications.filter((n) => n.type.toLowerCase() !== "chat");
            case "all":
            default:
                return notifications;
        }
    }, [notifications, activeFilter]);

    const contextValue = useMemo(
        () => ({
            notifications,
            filteredNotifications,
            unreadCount,
            isLoading,
            latestToast,
            isCenterOpen,
            bellAnchor,
            activeFilter,
            setActiveFilter,
            setBellAnchor,
            markRead,
            removeNotification,
            markAllRead,
            clearAll,
            dismissToast,
            refresh,
            openCenter,
            closeCenter,
            toggleCenter,
            hasPageUpdate,
            markPageChecked,
            playChime: playNotificationChime,
        }),
        [
            notifications,
            filteredNotifications,
            unreadCount,
            isLoading,
            latestToast,
            isCenterOpen,
            bellAnchor,
            activeFilter,
            setActiveFilter,
            setBellAnchor,
            markRead,
            removeNotification,
            markAllRead,
            clearAll,
            dismissToast,
            refresh,
            openCenter,
            closeCenter,
            toggleCenter,
            hasPageUpdate,
            markPageChecked,
        ]
    );

    return (
        <NotificationContext.Provider value={contextValue}>
            {children}
        </NotificationContext.Provider>
    );
}

export function useNotifications() {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error("useNotifications must be used within a NotificationProvider");
    }

    return context;
}
