import type { KeyboardEvent } from "react";
import {
    HiCheckCircle,
    HiExclamation,
    HiInformationCircle,
    HiOutlineX,
    HiXCircle,
    HiOutlineChatAlt2,
} from "react-icons/hi";
import { useTheme } from "../theme/ThemeContext";
import {
    getRelativeTime,
    type NotificationItem,
} from "../../services/notificationService";

interface NotificationCardProps {
    notification: NotificationItem;
    onActivate: (notification: NotificationItem) => void;
    unread?: boolean;
    toast?: boolean;
    onDismiss?: (id: string) => void;
}

const typeIcons = {
    success: HiCheckCircle,
    warning: HiExclamation,
    error: HiXCircle,
    info: HiInformationCircle,
    chat: HiOutlineChatAlt2,
};

export default function NotificationCard({
    notification,
    onActivate,
    unread = false,
    toast = false,
    onDismiss,
}: NotificationCardProps) {
    const { theme } = useTheme();
    const Icon =
        typeIcons[notification.type.toLowerCase() as keyof typeof typeIcons] ??
        typeIcons.info;

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.target !== event.currentTarget) {
            return;
        }

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onActivate(notification);
        }
    };

    return (
        <div
            role={toast ? "group" : "button"}
            tabIndex={0}
            aria-label={`${unread ? "Unread notification. " : ""}${notification.title}. ${notification.message}`}
            onClick={() => onActivate(notification)}
            onKeyDown={handleKeyDown}
            className={`group relative flex h-[76px] cursor-pointer items-center gap-2.5 overflow-hidden rounded-[16px] border px-3 shadow-sm outline-none transition-all hover:shadow-md focus-visible:ring-2 ${
                theme
                    ? `border-neutral-800 ${unread ? "bg-neutral-800/90 text-white" : "bg-neutral-900/80 text-white/80"} hover:border-slate-700 focus-visible:ring-blue-400`
                    : `border-neutral-200 ${unread ? "bg-red-50/70 text-neutral-900" : "bg-white text-neutral-700"} hover:border-slate-300 focus-visible:ring-red-500`
            }`}
        >
            <span
                aria-hidden="true"
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-linear-to-br text-white shadow-sm ${
                    theme ? "from-blue-500 to-indigo-700 shadow-blue-500/20" : "from-red-500 to-rose-700 shadow-red-500/20"
                }`}
            >
                <Icon className="text-lg" />
            </span>

            <span className="relative min-w-0 flex-1 self-stretch py-2">
                <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold leading-5">
                        {notification.title}
                    </span>
                    <time
                        dateTime={notification.createdAt}
                        className={`shrink-0 text-[10px] leading-4 font-mono ${
                            theme ? "text-white/60" : "text-neutral-500"
                        }`}
                    >
                        {getRelativeTime(notification.createdAt)}
                    </time>
                </span>
                <span
                    className={`line-clamp-2 text-[12px] leading-[1.35] ${
                        theme ? "text-white/65" : "text-neutral-600"
                    }`}
                >
                    {notification.message}
                </span>
            </span>

            {unread && (
                <span aria-hidden="true" className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                    <span
                        className={`relative inline-flex h-2 w-2 rounded-full ${
                            theme ? "bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.9)]" : "bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.9)]"
                        }`}
                    />
                </span>
            )}

            {onDismiss && (
                <button
                    type="button"
                    aria-label={`Dismiss notification: ${notification.title}`}
                    onClick={(event) => {
                        event.stopPropagation();
                        onDismiss(notification.id);
                    }}
                    className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 ${
                        theme
                            ? "bg-neutral-700/80 hover:bg-neutral-600 text-white"
                            : "bg-slate-200 hover:bg-slate-300 text-neutral-700"
                    }`}
                >
                    <HiOutlineX aria-hidden="true" className="text-xs" />
                </button>
            )}
        </div>
    );
}
