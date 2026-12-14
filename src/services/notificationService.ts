import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333";

export interface NotificationItem {
    id: string;
    type: string;
    title: string;
    message: string;
    relatedId: number | null;
    isRead: boolean;
    createdAt: string;
    link?: string | null;
    entity_type?: string;
    entity_id?: string;
    route_key?: string;
}

export interface NotificationList {
    notifications: NotificationItem[];
    unreadCount: number;
}

interface ApiErrorResponse {
    message?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function firstValue(record: Record<string, unknown>, keys: string[]): unknown {
    for (const key of keys) {
        if (record[key] !== undefined && record[key] !== null) {
            return record[key];
        }
    }
    return undefined;
}

function asString(value: unknown, fallback = ""): string {
    return typeof value === "string" || typeof value === "number" ? String(value) : fallback;
}

function asRelatedId(value: unknown): number | null {
    if (typeof value !== "number" && typeof value !== "string") {
        return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function asReadState(value: unknown): boolean {
    return value === true || value === 1 || value === "1" || value === "true";
}

export function normalizeNotification(value: unknown): NotificationItem | null {
    if (!isRecord(value)) {
        return null;
    }

    const type = asString(firstValue(value, ["type", "notificationType", "notification_type"]), "info");
    const title = asString(value.title, "Notification");
    const message = asString(value.message, "");
    const relatedId = asRelatedId(firstValue(value, ["relatedId", "related_id"]));
    const createdAt = asString(
        firstValue(value, ["createdAt", "created_at", "time", "timestamp"]),
        new Date().toISOString()
    );
    const rawId = firstValue(value, ["id", "notificationId", "notification_id"]);
    const normalizedId = rawId === undefined ? "" : String(rawId).trim();
    const stableId =
        normalizedId.length === 0
            ? [type, relatedId ?? "", createdAt, title, message].join(":")
            : normalizedId;
    const rawLink = firstValue(value, ["link", "route", "url", "href"]);
    const entityType = firstValue(value, ["entity_type", "entityType"]);
    const entityId = firstValue(value, ["entity_id", "entityId"]);
    const routeKey = firstValue(value, ["route_key", "routeKey"]);

    let resolvedLink = typeof rawLink === "string" && rawLink.length > 0 ? rawLink : null;
    if (!resolvedLink && type.toLowerCase() === "chat") {
        resolvedLink = "/dashboard/community";
    }

    return {
        id: stableId,
        type,
        title,
        message,
        relatedId,
        isRead: asReadState(firstValue(value, ["isRead", "is_read", "read"])),
        createdAt,
        link: resolvedLink,
        ...(typeof entityType === "string" ? { entity_type: entityType } : {}),
        ...(typeof entityId === "string" || typeof entityId === "number"
            ? { entity_id: String(entityId) }
            : {}),
        ...(typeof routeKey === "string" ? { route_key: routeKey } : {}),
    };
}

function unwrapNotifications(value: unknown): NotificationList {
    const payload = isRecord(value) && "data" in value ? value.data : value;
    const notifications = (Array.isArray(payload) ? payload : [])
        .map(normalizeNotification)
        .filter((notification): notification is NotificationItem => notification !== null);
    const unreadCount = isRecord(value) ? asRelatedId(value.unread_count) : null;

    return {
        notifications,
        unreadCount: unreadCount ?? notifications.filter(({ isRead }) => !isRead).length,
    };
}

function getErrorMessage(error: unknown, fallback: string): string {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
        return error.response?.data?.message || error.message || fallback;
    }
    return error instanceof Error ? error.message : fallback;
}

const requestConfig = {
    withCredentials: true,
};

export async function getNotifications(): Promise<NotificationList> {
    try {
        const response = await axios.get<unknown>(`${API_URL}/notifications`, requestConfig);
        return unwrapNotifications(response.data);
    } catch (error: unknown) {
        throw new Error(getErrorMessage(error, "Failed to fetch notifications"), { cause: error });
    }
}

export async function markNotificationRead(id: string): Promise<void> {
    try {
        await axios.put(`${API_URL}/notifications/${encodeURIComponent(id)}/read`, {}, requestConfig);
    } catch (error: unknown) {
        throw new Error(getErrorMessage(error, "Failed to mark notification as read"), { cause: error });
    }
}

export async function markAllNotificationsRead(): Promise<void> {
    try {
        await axios.put(`${API_URL}/notifications/read-all`, {}, requestConfig);
    } catch (error: unknown) {
        throw new Error(getErrorMessage(error, "Failed to mark notifications as read"), {
            cause: error,
        });
    }
}

export async function deleteNotification(id: string): Promise<void> {
    try {
        await axios.delete(`${API_URL}/notifications/${encodeURIComponent(id)}`, requestConfig);
    } catch {
        try {
            await markNotificationRead(id);
        } catch {}
    }
}

export async function clearAllNotifications(): Promise<void> {
    try {
        await axios.delete(`${API_URL}/notifications/clear-all`, requestConfig);
    } catch {
        try {
            await markAllNotificationsRead();
        } catch {}
    }
}

const NOTIFICATION_SOUND_PATH = "/Notify.mp3";
let notificationAudioInstance: HTMLAudioElement | null = null;

export function playNotificationChime(): void {
    try {
        if (typeof window === "undefined") {
            return;
        }

        const isMuted = localStorage.getItem("settings_sound_enabled") === "false";
        if (isMuted) {
            return;
        }

        if (typeof Audio !== "undefined") {
            if (!notificationAudioInstance) {
                notificationAudioInstance = new Audio(NOTIFICATION_SOUND_PATH);
                notificationAudioInstance.preload = "auto";
            }

            notificationAudioInstance.currentTime = 0;
            const playPromise = notificationAudioInstance.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => {
                    const fallbackAudio = new Audio(NOTIFICATION_SOUND_PATH);
                    fallbackAudio.play().catch(() => {});
                });
            }
        }
    } catch {}
}

export function getRelativeTime(value: string): string {
    const timestamp = new Date(value).getTime();
    if (!value || !Number.isFinite(timestamp)) {
        return "Just now";
    }

    const diffMs = Date.now() - timestamp;
    const minutes = Math.max(0, Math.floor(diffMs / 60000));
    if (minutes < 1) {
        return "Just now";
    }
    if (minutes < 60) {
        return `${minutes}m ago`;
    }

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
        return `${hours}h ago`;
    }

    const days = Math.floor(hours / 24);
    if (days < 7) {
        return `${days}d ago`;
    }

    return new Date(timestamp).toLocaleDateString();
}

export const notificationService = {
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
    playNotificationChime,
    getRelativeTime,
    normalizeNotification,
};
