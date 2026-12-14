/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useTheme } from "../../../components/theme/ThemeContext";
import { DEFAULT_CHAT_THEME_ID } from "../../../components/chat/chatThemes";
import { groupService, type GroupData } from "../../../services/groupService";
import { applyRemoteReactions, getVisibleMessagesPlus as getVisibleMessagesShared, setPeerRead, updateMessage } from "./utils/messageStore";
import { isReactionPending, useMessageActions } from "../gurukul-community/hooks/useMessageActions";
import { useTyping, isTypingEvent, typingLabel } from "./hooks/Usetyping";
import { useReadReceipts } from "./hooks/useReadReceipts";
import {
    PAGE_SIZE,
    INVITE_PARAM,
    EMPTY_MESSAGES,
    DEFAULT_META,
    DEFAULT_SHARED,
    EMPTY_BUCKETS,
    FALLBACK_USER,
    PALETTE_LIGHT,
    PALETTE_DARK,
    MUTE_OPTIONS,
    ttlLabel,
    CHAT_THEME_DEFAULT_KEY,
    CHAT_API_BASE,
} from "./constants";
import {
    jsonCache,
    writeJson,
    saveChatThemeValue,
    removeChatThemeValue,
    chatThemeStorageKey,
    resolveStoredChatTheme,
    saveMessage,
    syncRemotePeerMessages,
    metaKey,
    getLastRead,
    markRead,
    getMeta,
    getShared,
    purgeExpired,
    dmKey,
    loadMessages,
    loadFileData,
    generateUUID,
} from "./utils/storage";
import {
    resolveBaseUser,
    fetchAllUsers,
    normalizeUser,
    hashStr,
    isSuperRole,
} from "./utils/userHelpers";
import {
    formatDay,
    downloadText,
    buildExportText,
    safeFileName,
} from "./utils/formatters";
import {
    isImageMime,
    buildBuckets,
} from "./utils/linksAndMedia";
import {
    fetchRemoteMessages,
    postRemoteMessage,
    sendDirectMessage,
    lookupUserBySuid,
    fetchConversations,
    fetchPeerMessagesWithMeta,
    fetchChatUsers,
    fetchChatPresence,
    pingChatPresence,
    toMessage,
    fetchChatUploadConfig,
    getChatUploadKind,
    requestChatUploadSignature,
    uploadChatFile,
    type ChatUploadConfig,
    type UploadedChatAttachment,
    fetchChatGroup,
    patchChatGroup,
    patchChatGroupSettings,
    setChatGroupAdmin,
    addChatGroupMembers,
    removeChatGroupMember,
    leaveChatGroup,
    fetchChatInvite,
    joinChatInvite,
    fetchChatGroupRequests,
    decideChatGroupRequest,
    fetchDmChatSettings,
    patchDmChatSettings,
    type ChatGroupData,
    type ChatGroupSettingsPatch,
    type ChatPendingRequest,
    type DmChatSettings,
} from "./utils/api";
import { transmitClient } from "../../../lib/transmitClient";
import { ConversationList } from "./core/ConversationList";
import { ChatArea } from "./core/ChatArea";
import { NewChatModal } from "./core/NewChatModal";
import type {
    ChatMessage,
    ChatUser,
    ConvItem,
    ConvMeta,
    DialogKind,
    DirUser,
    FilterTab,
    InfoView,
    MediaBuckets,
    MediaItem,
    MediaTab,
    SharedSettings,
} from "./types";

const COMMUNITY_HISTORY_KEY = "gurukulCommunityScreen";

const pushCommunityHistory = (screen: "chat" | "info") => {
    const currentState = window.history.state;
    window.history.pushState(
        {
            ...(typeof currentState === "object" && currentState !== null ? currentState : {}),
            [COMMUNITY_HISTORY_KEY]: screen,
        },
        "",
    );
};

export default function GurukulCommunity() {
    const { theme } = useTheme();

    const [groups, setGroups] = useState<GroupData[]>([]);
    const [apiUsers, setApiUsers] = useState<any[]>([]);
    const [onlineUsers, setOnlineUsers] = useState<Set<string>>(() => new Set());
    const [customPeers, setCustomPeers] = useState<Map<string, DirUser>>(new Map());
    const [serverConvs, setServerConvs] = useState<Map<string, { preview: string; lastTime: string | null; unread: number; conversationId?: string }>>(new Map());
    const [loading, setLoading] = useState(true);

    // Active conversation
    const [activeGroupId, setActiveGroupId] = useState<number | null>(null);
    const [activeChatGroup, setActiveChatGroup] = useState<ChatGroupData | null>(null);
    const [pendingRequests, setPendingRequests] = useState<ChatPendingRequest[]>([]);
    const [dmSettings, setDmSettings] = useState<DmChatSettings | null>(null);
    const [activePeerId, setActivePeerId] = useState<string | null>(null);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [highlightId, setHighlightId] = useState<string | null>(null);

    // Overlays inside the chat
    const [infoOpen, setInfoOpen] = useState(false);
    const [infoView, setInfoView] = useState<InfoView>("main");
    const [dialog, setDialog] = useState<DialogKind>(null);
    const [themePickerOpen, setThemePickerOpen] = useState(false);
    const [chatThemeId, setChatThemeId] = useState(DEFAULT_CHAT_THEME_ID);
    const [applyThemeToAll, setApplyThemeToAll] = useState(false);
    const [themeConversationKey, setThemeConversationKey] = useState<string | null>(null);

    // Media, links and docs
    const [mediaTab, setMediaTab] = useState<MediaTab>("media");
    const [mediaScope, setMediaScope] = useState<"chat" | "all">("chat");
    const [lightbox, setLightbox] = useState<{ items: MediaItem[]; index: number } | null>(null);
    const lightboxOpen = !!lightbox;

    // "Add members" screen
    const [addSel, setAddSel] = useState<string[]>([]);
    const [addQuery, setAddQuery] = useState("");

    // Left list state
    const [filter, setFilter] = useState<FilterTab>("all");
    const [search, setSearch] = useState("");

    // "version" changes whenever stored chat data changes; "now" is refreshed every 30s
    const [version, setVersion] = useState(0);
    const [now, setNow] = useState(() => Date.now());
    const [sessionStart] = useState(() => Date.now());
    const [uploadConfig, setUploadConfig] = useState<ChatUploadConfig | null>(null);

    // New message modal
    const [newOpen, setNewOpen] = useState(false);
    const [newSearch, setNewSearch] = useState("");

    const messagesRef = useRef<HTMLDivElement>(null);
    const messagesLive = useRef<ChatMessage[]>(EMPTY_MESSAGES);
    const nearBottomRef = useRef(true);
    const lastScrollConv = useRef<string | null>(null);
    const prependRef = useRef<number | null>(null);
    const toastedRef = useRef<Map<string, number>>(new Map());
    const joinHandled = useRef(false);
    const sendingClientsRef = useRef(new Set<string>());
    const pendingUploadFilesRef = useRef(new Map<string, File>());

    const baseMe = useMemo(() => resolveBaseUser() ?? FALLBACK_USER, []);
    const [searchParams, setSearchParams] = useSearchParams();

    const bump = useCallback(() => setVersion((v) => v + 1), []);
    const serverConvsRef = useRef(serverConvs);

    useEffect(() => {
        serverConvsRef.current = serverConvs;
    }, [serverConvs]);

    /* ------------------------------ API & Data ------------------------------ */
    const fetchGroups = async () => {
        setLoading(true);
        try {
            let list: GroupData[] | null = null;

            // Normal members only see the groups they belong to
            if (!baseMe.isSuper && baseMe.suid !== FALLBACK_USER.suid) {
                const mine = await groupService.getGroupsByMember(Number(baseMe.suid));
                if (mine.success && Array.isArray(mine.data)) {
                    list = mine.data;
                } else {
                    list = [];
                }
            } else {
                const all = await groupService.getAllGroups();
                if (all.success && Array.isArray(all.data)) list = all.data;
                else toast.error(all.message || "Error occurred while fetching groups");
            }
            if (list) setGroups([...list].sort((a, b) => a.group_id - b.group_id));
        } catch (error: any) {
            toast.error(error.message || "Error occurred while fetching groups");
        } finally {
            setLoading(false);
        }
    };

    const syncConversations = useCallback(async () => {
        if (baseMe.role === "STUDENT") return;
        try {
            const list = await fetchConversations();
            if (Array.isArray(list) && list.length > 0) {
                setCustomPeers((prev) => {
                    const next = new Map(prev);
                    list.forEach((item: any) => {
                        const other = item.other_user;
                        if (other && other.suid && !next.has(String(other.suid))) {
                            next.set(String(other.suid), {
                                suid: String(other.suid),
                                name: other.nickname || other.name || `User #${other.suid}`,
                                avatar: other.avatar || null,
                                role_code: other.role_code || "User",
                                isSuper: isSuperRole(other.role_code, other.name),
                            });
                        }
                    });
                    return next;
                });

                setServerConvs((prev) => {
                    const next = new Map(prev);
                    list.forEach((item: any) => {
                        const other = item.other_user;
                        if (other && other.suid) {
                            next.set(String(other.suid), {
                                preview: item.last_message_preview || "No messages yet",
                                lastTime: item.last_message_at || null,
                                unread: Number(item.unread_count || 0),
                                conversationId: String(item.id ?? item.conversation_id ?? ""),
                            });
                        }
                    });
                    return next;
                });
                setVersion((v) => v + 1);
            }
        } catch (e) {
            console.warn("Failed to sync remote conversations:", e);
        }
    }, [baseMe.suid, baseMe.role]);

    const loadUsers = useCallback(async () => {
        const users = await fetchChatUsers();
        setApiUsers(users ?? await fetchAllUsers());
    }, []);

    useEffect(() => {
        fetchGroups();
        void loadUsers();
        void fetchChatUploadConfig().then((config) => {
            if (config) setUploadConfig(config);
        });
        syncConversations();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadUsers, syncConversations]);

    useEffect(() => {
        const onFocus = () => void loadUsers();
        window.addEventListener("focus", onFocus);
        return () => window.removeEventListener("focus", onFocus);
    }, [loadUsers]);

    useEffect(() => {
        let interval: number | null = null;
        let disposed = false;
        const refreshPresence = async () => {
            if (document.visibilityState !== "visible") return;
            await pingChatPresence();
            const users = await fetchChatPresence();
            if (!disposed && users && document.visibilityState === "visible") {
                const next = new Set(users);
                setOnlineUsers((current) =>
                    current.size === next.size && [...current].every((suid) => next.has(suid)) ? current : next
                );
            }
        };
        const start = () => {
            if (interval !== null || document.visibilityState !== "visible") return;
            refreshPresence();
            interval = window.setInterval(refreshPresence, 30000);
        };
        const onVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                start();
            } else if (interval !== null) {
                window.clearInterval(interval);
                interval = null;
            }
        };
        start();
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            disposed = true;
            if (interval !== null) window.clearInterval(interval);
            document.removeEventListener("visibilitychange", onVisibilityChange);
        };
    }, []);

    /* ------------------------------ Directory & Users ------------------------------ */
    const rawDirectory = useMemo<DirUser[]>(() => {
        const map = new Map<string, DirUser>();
        const add = (raw: any) => {
            const u = normalizeUser(raw);
            if (u && !map.has(u.suid)) map.set(u.suid, u);
        };
        apiUsers.forEach(add);
        groups.forEach((g) => (g.members || []).forEach(add));
        customPeers.forEach((u) => {
            if (!map.has(u.suid)) map.set(u.suid, u);
        });
        return Array.from(map.values());
    }, [apiUsers, groups, customPeers]);

    const me = useMemo<ChatUser>(() => {
        const match = rawDirectory.find((u) => String(u.suid) === String(baseMe.suid));
        if (!match) return baseMe;
        return {
            ...baseMe,
            suid: match.suid,
            name: match.name || baseMe.name,
            avatar: baseMe.avatar ?? match.avatar,
            role: baseMe.role ?? match.role_code,
            isSuper: baseMe.isSuper || match.isSuper,
        };
    }, [rawDirectory, baseMe]);

    const meRef = useRef<ChatUser>(me);
    useEffect(() => {
        meRef.current = me;
    }, [me]);

    const isStudent = useMemo(
        () => me.role === "STUDENT" || baseMe.role === "STUDENT",
        [me.role, baseMe.role]
    );

    const directory = useMemo<DirUser[]>(() => {
        if (rawDirectory.some((u) => u.suid === me.suid)) return rawDirectory;
        return [...rawDirectory, { suid: me.suid, name: me.name, avatar: me.avatar, role_code: me.role, isSuper: me.isSuper }];
    }, [rawDirectory, me]);

    const avatarBySuid = useMemo(() => new Map(directory.map((u) => [u.suid, u.avatar] as const)), [directory]);
    const userBySuid = useMemo(() => new Map(directory.map((u) => [u.suid, u] as const)), [directory]);

    const otherUsers = useMemo(
        () => directory.filter((u) => u.suid !== me.suid).sort((a, b) => a.name.localeCompare(b.name)),
        [directory, me.suid]
    );

    /** Members of a group = members from the server + people added from this app. */
    const membersOf = useCallback(
        (g: GroupData): any[] => {
            void version;
            const base = ((g.members || []) as any[]).slice();
            const added = getShared(`group_${g.group_id}`).added;
            if (!added.length) return base;
            const have = new Set(base.map((m) => String(m.suid)));
            added.forEach((id) => {
                if (have.has(id)) return;
                const u = directory.find((d) => d.suid === id);
                if (u) {
                    base.push({ suid: u.suid, name: u.name, avatar: u.avatar, role_code: u.role_code });
                    have.add(id);
                }
            });
            return base;
        },
        [directory, version]
    );

    const groupsOfUser = useCallback(
        (suid: string) => groups.filter((g) => membersOf(g).some((m) => String(m.suid) === suid)),
        [groups, membersOf]
    );

    /* ------------------------------ Active Chat State ------------------------------ */
    const activeGroup = useMemo(() => groups.find((g) => g.group_id === activeGroupId) || null, [groups, activeGroupId]);
    const activePeer = useMemo(() => directory.find((u) => u.suid === activePeerId) || null, [directory, activePeerId]);

    const convKey = activeGroup ? `group_${activeGroup.group_id}` : activePeer ? dmKey(me.suid, activePeer.suid) : null;
    const convKeyRef = useRef(convKey);
    useEffect(() => {
        convKeyRef.current = convKey;
    }, [convKey]);
    const activePeerIdRef = useRef(activePeerId);
    useEffect(() => {
        activePeerIdRef.current = activePeerId;
    }, [activePeerId]);
    const activeGroupIdRef = useRef(activeGroupId);
    useEffect(() => {
        activeGroupIdRef.current = activeGroupId;
    }, [activeGroupId]);
    const chatTitle = activeChatGroup ? activeChatGroup.name : activeGroup ? activeGroup.group_name : activePeer?.name || "";

    const activeMembers = useMemo(
        () => activeChatGroup?.members
            ? activeChatGroup.members.map((member) => ({
                suid: member.suid,
                name: member.name,
                avatar: member.avatar ?? undefined,
                role_code: member.role_code,
                is_admin: member.is_admin,
            })).sort((a, b) => {
                const aAdmin = a.is_admin || me.isSuper && a.suid === me.suid;
                const bAdmin = b.is_admin || me.isSuper && b.suid === me.suid;
                if (aAdmin !== bAdmin) return aAdmin ? -1 : 1;
                const aSelf = a.suid === me.suid;
                const bSelf = b.suid === me.suid;
                if (aSelf !== bSelf) return aSelf ? -1 : 1;
                return a.name.localeCompare(b.name);
            })
            : (activeGroup ? membersOf(activeGroup) : []),
        [activeChatGroup, activeGroup, membersOf, me.isSuper, me.suid]
    );
    const isMember = !!activeChatGroup
        ? activeChatGroup.my_role === "admin" || activeChatGroup.my_role === "member"
        : !!activeGroup && activeMembers.some((m) => String(m.suid) === me.suid);

    const shared = useMemo<SharedSettings>(() => {
        const local = convKey ? getShared(convKey) : DEFAULT_SHARED;
        if (!activeChatGroup && activePeer) {
            return {
                ...local,
                ttl: dmSettings?.ttl_ms ?? 0,
                advPrivacy: dmSettings?.advanced_privacy ?? false,
                onlyAdminsSend: false,
                admins: [],
                added: [],
                pending: [],
                historyFrom: {},
            };
        }
        if (!activeChatGroup) {
            return {
                ...local,
                ttl: 0,
                ttlSince: 0,
                advPrivacy: false,
                onlyAdminsSend: false,
                membersEditSettings: false,
                membersAdd: false,
                membersInvite: false,
                sendHistory: true,
                approveNew: false,
                admins: [],
                added: [],
                pending: [],
                historyFrom: {},
            };
        }
        return {
            ...local,
            ttl: activeChatGroup.ttl_ms ?? 0,
            advPrivacy: activeChatGroup.advanced_privacy,
            onlyAdminsSend: activeChatGroup.settings.send_messages === "admins",
            membersEditSettings: activeChatGroup.settings.edit_settings === "everyone",
            membersAdd: activeChatGroup.settings.add_members === "everyone",
            membersInvite: activeChatGroup.settings.share_invite === "everyone",
            sendHistory: activeChatGroup.settings.send_history === "everyone",
            approveNew: activeChatGroup.settings.approve_new,
            admins: activeChatGroup.admin_suids,
            added: [],
            pending: pendingRequests.map((request) => request.suid),
            historyFrom: {},
        };
    }, [convKey, activeChatGroup, pendingRequests, activePeer, dmSettings]);

    const meta = useMemo<ConvMeta>(() => {
        void version;
        return convKey ? getMeta(me.suid, convKey) : DEFAULT_META;
    }, [convKey, me.suid, version]);

    const meAdmin = activeChatGroup?.my_role === "admin";
    const adminBlocked = !!activeChatGroup && !activeChatGroup.can.send_messages;
    const canSend = activeChatGroup
        ? activeChatGroup.can.send_messages
        : !!activeGroup ? (isMember || me.isSuper) : !!activePeer;

    const canEditSettings = !!activeGroup ? !!activeChatGroup?.can.edit_settings : true;
    const canAdd = !!activeChatGroup?.can.add_members;
    const canInvite = !!activeChatGroup?.can.share_invite;

    const typingRecipients = useMemo(
        () =>
            activeGroup
                ? activeMembers.map((m) => String(m.suid)).filter((id) => id !== me.suid)
                : activePeer
                    ? [activePeer.suid]
                    : [],
        [activeGroup, activeMembers, activePeer, me.suid]
    );
    const typing = useTyping({ me, convKey, recipients: typingRecipients, directory, enabled: canSend });
    const { handleRealtime: handleTypingRealtime, clearFrom: clearTypingFrom, stop: stopTyping } = typing;

    const messages = useMemo<ChatMessage[]>(() => {
        void version;
        if (!convKey) return EMPTY_MESSAGES;
        return getVisibleMessagesShared(convKey, me.suid, now);
    }, [convKey, me.suid, version, now]);

    const onReadMarked = useCallback(() => {
        if (!convKey || !activePeerId) return;
        markRead(convKey);
        setServerConvs((prev) => {
            const next = new Map(prev);
            const current = next.get(activePeerId);
            if (current) next.set(activePeerId, { ...current, unread: 0 });
            return next;
        });
        setVersion((v) => v + 1);
    }, [activePeerId, convKey]);

    useReadReceipts({
        convKey,
        peerId: activePeerId,
        groupId: activeGroupId,
        meSuid: me.suid,
        messages,
        enabled: document.visibilityState === "visible" && (!!activePeerId || !!activeGroupId),
        onMarked: onReadMarked,
    });

    useLayoutEffect(() => {
        messagesLive.current = messages;
    }, [messages]);

    const starredSet = useMemo(() => new Set(meta.starred), [meta.starred]);
    const starredMessages = useMemo(() => messages.filter((m) => starredSet.has(m.id)), [messages, starredSet]);

    const shown = useMemo(
        () => (messages.length > visibleCount ? messages.slice(-visibleCount) : messages),
        [messages, visibleCount]
    );
    const hasEarlier = messages.length > shown.length;

    const rows = useMemo(() => {
        const palette = theme ? PALETTE_DARK : PALETTE_LIGHT;
        const isGroup = !!activeGroup;
        const days = shown.map((m) => formatDay(m.time));
        return shown.map((m, i) => {
            const showDay = i === 0 || days[i - 1] !== days[i];
            const mine = m.sender_suid === me.suid;
            const sameSender = i > 0 && shown[i - 1].sender_suid === m.sender_suid && !showDay;
            return {
                m,
                day: showDay ? days[i] : null,
                mine,
                sameSender,
                showName: isGroup && !mine && !sameSender,
                nameColor: palette[hashStr(m.sender_suid) % palette.length],
                avatar: avatarBySuid.get(m.sender_suid),
            };
        });
    }, [shown, activeGroup, me.suid, theme, avatarBySuid]);

    /* ------------------------------ Effects ------------------------------ */

    // Other browser tabs changed chat data -> drop cache & refresh
    useEffect(() => {
        const onStorage = (e: StorageEvent) => {
            if (e.key === null) jsonCache.clear();
            else if (e.key.startsWith("gurukul_chat_")) jsonCache.delete(e.key);
            else return;
            setVersion((v) => v + 1);
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);

    // Realtime chat subscription via Transmit (WhatsApp style instant messaging)
    useEffect(() => {
        const currentSuid = me.suid;
        if (!currentSuid || currentSuid === FALLBACK_USER.suid) return;

        const channel = `chat/${currentSuid}`;
        const sub = transmitClient.subscription(channel);
        let active = true;

        void sub.create().then(() => {
            if (!active) return;
            sub.onMessage((payload: any) => {
                if (!active || !payload) return;
                if (isTypingEvent(payload)) {
                    handleTypingRealtime(payload);
                    return;
                }
                const { event, message } = payload;
                if (event === "group.updated") {
                    const groupId = Number(payload.group_id);
                    if (!Number.isFinite(groupId)) return;
                    void fetchChatGroup(groupId).then((group) => {
                        setGroups((current) => group
                            ? current
                            : current.filter((item) => item.group_id !== groupId));
                        if (activeGroupIdRef.current === groupId) {
                            if (!group) {
                                setActiveGroupId(null);
                                setActiveChatGroup(null);
                                toast.error("You are no longer a member of this group");
                            } else {
                                setActiveChatGroup(group);
                            }
                        }
                        if (group) {
                            setGroups((current) => current.map((item) =>
                                item.group_id === groupId
                                    ? {
                                        ...item,
                                        group_name: group.name,
                                        description: group.description,
                                        members: group.members.map((member) => ({
                                            suid: Number(member.suid),
                                            name: member.name,
                                            avatar: member.avatar ?? undefined,
                                            role_code: member.role_code,
                                        })),
                                    }
                                    : item
                            ));
                        }
                        setVersion((v) => v + 1);
                    });
                    if (activeGroupIdRef.current === groupId) {
                        void fetchChatGroupRequests(groupId).then((requests) => setPendingRequests(requests ?? []));
                    }
                    return;
                }
                if (event === "dm.settings.updated") {
                    const peerSuid = String(payload.peer_suid ?? "");
                    if (peerSuid && peerSuid === activePeerIdRef.current) {
                        setDmSettings({
                            ttl_ms: typeof payload.ttl_ms === "number" ? payload.ttl_ms : null,
                            advanced_privacy: payload.advanced_privacy === true,
                        });
                        setVersion((v) => v + 1);
                    }
                    return;
                }
                if (event === "presence.changed") {
                    const suid = String(payload.suid ?? "");
                    if (suid) {
                        setOnlineUsers((current) => {
                            const next = new Set(current);
                            if (payload.online === true) next.add(suid);
                            else next.delete(suid);
                            return next;
                        });
                    }
                    return;
                }
                if (event === "message.reaction") {
                    let key: string | null = null;
                    if (payload.kind === "group") {
                        const eventKey = String(payload.conv_key || "");
                        const groupId = Number(payload.group_id);
                        key = eventKey.startsWith("group_")
                            ? eventKey
                            : Number.isFinite(groupId)
                                ? `group_${groupId}`
                                : null;
                    } else if (payload.kind === "dm") {
                        const peerSuid = String(payload.peer_suid || "").trim();
                        const currentSuid = meRef.current.suid;
                        if (!peerSuid || peerSuid === currentSuid) return;
                        key = dmKey(currentSuid, peerSuid);
                    }
                    if (!key) return;
                    const currentSuid = meRef.current.suid;
                    const messageId = payload.message_id == null ? undefined : String(payload.message_id);
                    const clientId = payload.client_id ? String(payload.client_id) : undefined;
                    if (
                        String(payload.user_suid || "") === currentSuid &&
                        isReactionPending(key, messageId, clientId)
                    ) {
                        return;
                    }
                    if (applyRemoteReactions(key, { id: messageId, clientId }, payload.reactions)) {
                        setVersion((v) => v + 1);
                    }
                    return;
                }
                if (event === "group.message.created" && message) {
                    const groupId = Number(payload.group_id);
                    if (!Number.isFinite(groupId)) return;
                    const currentMe = meRef.current;
                    const fromUser = payload.from_user || {};
                    const senderSuid = String(message.sender_suid ?? message.sender_id ?? fromUser.suid ?? "").trim();
                    if (!senderSuid) return;
                    const key = `group_${groupId}`;
                    const groupMessage = toMessage(key, {
                        ...message,
                        sender_suid: senderSuid,
                        sender_name: fromUser.name || message.sender_name || `User #${senderSuid}`,
                        time: message.time || message.created_at || new Date().toISOString(),
                        ...(senderSuid === currentMe.suid ? { deliveryStatus: "sent" } : {}),
                    });
                    if (!saveMessage(groupMessage, true)) {
                        console.warn("[CHAT] Could not store realtime group message");
                        return;
                    }
                    if (senderSuid !== currentMe.suid) {
                        setCustomPeers((prev) => {
                            if (prev.has(senderSuid)) return prev;
                            const next = new Map(prev);
                            next.set(senderSuid, {
                                suid: senderSuid,
                                name: fromUser.name || `User #${senderSuid}`,
                                avatar: fromUser.avatar || null,
                                role_code: "User",
                                isSuper: false,
                            });
                            return next;
                        });
                        clearTypingFrom(key, senderSuid);
                    }
                    setVersion((v) => v + 1);
                } else if (event === "message.created" && payload.kind !== "group" && message) {
                    const currentMe = meRef.current;
                    const senderSuid = String(message.sender_id);
                    const peerSuid = String(
                        payload.peer_suid ||
                        (senderSuid === currentMe.suid ? (payload.to_suid || payload.to_user_id || "") : senderSuid)
                    ).trim();

                    if (!peerSuid || peerSuid === currentMe.suid) return;

                    const senderName = payload.from_user?.name || (senderSuid === currentMe.suid ? currentMe.name : `User #${senderSuid}`);
                    const senderAvatar = payload.from_user?.avatar || (senderSuid === currentMe.suid ? currentMe.avatar : null);

                    setCustomPeers((prev) => {
                        if (prev.has(peerSuid)) return prev;
                        const next = new Map(prev);
                        next.set(peerSuid, {
                            suid: peerSuid,
                            name: senderSuid === peerSuid ? senderName : `User #${peerSuid}`,
                            avatar: senderSuid === peerSuid ? senderAvatar : null,
                            role_code: "User",
                            isSuper: false,
                        });
                        return next;
                    });

                    const k = dmKey(currentMe.suid, peerSuid);
                    const incomingForOpenVisibleChat =
                        senderSuid !== currentMe.suid &&
                        k === convKeyRef.current &&
                        document.visibilityState === "visible";

                    setServerConvs((prev) => {
                        const next = new Map(prev);
                        next.set(peerSuid, {
                            preview: message.body || "New message",
                            lastTime: message.created_at || new Date().toISOString(),
                            unread: senderSuid === currentMe.suid || incomingForOpenVisibleChat ? 0 : 1,
                            conversationId: String(payload.conversation_id || prev.get(peerSuid)?.conversationId || ""),
                        });
                        return next;
                    });

                    const chatMsg = toMessage(k, {
                        ...message,
                        sender_suid: senderSuid,
                        sender_name: senderName,
                        time: message.created_at || new Date().toISOString(),
                        text: message.body || "",
                        ...(senderSuid === currentMe.suid ? { deliveryStatus: "sent" } : {}),
                    });
                    saveMessage(chatMsg, true);
                    if (senderSuid !== currentMe.suid) clearTypingFrom(k, senderSuid);
                    setVersion((v) => v + 1);
                } else if (event === "message.deleted") {
                    const messageId = payload.message_id == null ? "" : String(payload.message_id);
                    const conversationId = String(payload.conversation_id || "");
                    const peerSuid = [...serverConvsRef.current.entries()]
                        .find(([, details]) => details.conversationId === conversationId)?.[0];
                    if (messageId && peerSuid) {
                        const key = dmKey(meRef.current.suid, peerSuid);
                        const changed = updateMessage(key, messageId, (current) => ({
                            ...current,
                            text: "",
                            file: undefined,
                            replyTo: undefined,
                            forwarded: false,
                            reactions: undefined,
                            deleted: true,
                        }));
                        if (changed) {
                        }
                    }
                    setVersion((v) => v + 1);
                } else if (event === "conversation.read") {
                    const currentMe = meRef.current;
                    const readerId = String(payload.reader_id ?? "");
                    const upTo = Number(payload.up_to_message_id);
                    if (!readerId || !Number.isFinite(upTo)) return;
                    if (readerId !== currentMe.suid) {
                        const key = dmKey(currentMe.suid, readerId);
                        const at = payload.read_at ? Date.parse(payload.read_at) : Date.now();
                        if (setPeerRead(key, upTo, at)) setVersion((v) => v + 1);
                    } else {
                        const peer = String(payload.peer_suid ?? "");
                        if (peer) {
                            markRead(dmKey(currentMe.suid, peer));
                            setServerConvs((prev) => {
                                const next = new Map(prev);
                                const current = next.get(peer);
                                if (current) next.set(peer, { ...current, unread: 0 });
                                return next;
                            });
                            setVersion((v) => v + 1);
                        }
                    }
                }
            });
        }).catch((err) => {
            console.warn("Transmit chat stream notice:", err);
        });

        let reconnecting = false;
        const onDisconnected = () => {
            reconnecting = true;
        };
        const onReconnecting = () => {
            reconnecting = true;
        };
        const onConnected = () => {
            if (!active || !reconnecting) return;
            reconnecting = false;
            const key = convKeyRef.current;
            if (!key) return;
            const peerId = activePeerIdRef.current;
            const refresh = peerId && !key.startsWith("group_")
                ? fetchPeerMessagesWithMeta(peerId).then((result) => result?.messages ?? null)
                : fetchRemoteMessages(key);
            void refresh.then((list) => {
                if (!list || !active || convKeyRef.current !== key) return;
                syncRemotePeerMessages(key, list);
                setVersion((v) => v + 1);
            });
        };
        transmitClient.on("disconnected", onDisconnected);
        transmitClient.on("reconnecting", onReconnecting);
        transmitClient.on("connected", onConnected);

        return () => {
            active = false;
            transmitClient.off("disconnected", onDisconnected);
            transmitClient.off("reconnecting", onReconnecting);
            transmitClient.off("connected", onConnected);
            void sub.delete().catch(() => { });
        };
    }, [me.suid, handleTypingRealtime, clearTypingFrom]);

    // When opening a DM chat, sync past messages with this peer from server
    useEffect(() => {
        if (!activePeerId || !me.suid) return;
        void fetchPeerMessagesWithMeta(activePeerId).then((result) => {
            if (result) {
                const k = dmKey(me.suid, activePeerId);
                syncRemotePeerMessages(k, result.messages);
                const conversationId = result.meta?.conversation_id;
                if (conversationId) {
                    setServerConvs((prev) => {
                        const next = new Map(prev);
                        const current = next.get(activePeerId);
                        next.set(activePeerId, {
                            preview: current?.preview ?? "No messages yet",
                            lastTime: current?.lastTime ?? null,
                            unread: current?.unread ?? 0,
                            conversationId,
                        });
                        return next;
                    });
                }
                if (result.meta?.peer_last_read_message_id) {
                    setPeerRead(
                        k,
                        Number(result.meta.peer_last_read_message_id),
                        result.meta.peer_last_read_at ? Date.parse(result.meta.peer_last_read_at) : Date.now()
                    );
                }
                setVersion((v) => v + 1);
            }
        });
    }, [activePeerId, me.suid]);

    useEffect(() => {
        if (!activeGroupId) {
            setActiveChatGroup(null);
            setPendingRequests([]);
            return;
        }
        let active = true;
        setActiveChatGroup(null);
        void fetchChatGroup(activeGroupId).then((group) => {
            if (!active) return;
            if (!group) {
                setActiveChatGroup(null);
                setPendingRequests([]);
                setGroups((current) => current.filter((item) => item.group_id !== activeGroupId));
                setActiveGroupId(null);
                return;
            }
            setActiveChatGroup(group);
        });
        return () => {
            active = false;
        };
    }, [activeGroupId]);

    useEffect(() => {
        if (!activeChatGroup || activeChatGroup.my_role !== "admin") {
            setPendingRequests([]);
            return;
        }
        let active = true;
        void fetchChatGroupRequests(activeChatGroup.id).then((requests) => {
            if (active) setPendingRequests(requests ?? []);
        });
        return () => {
            active = false;
        };
    }, [activeChatGroup?.id, activeChatGroup?.my_role]);

    useEffect(() => {
        if (!activePeerId) {
            setDmSettings(null);
            return;
        }
        let active = true;
        void fetchDmChatSettings(activePeerId).then((settings) => {
            if (active) setDmSettings(settings);
        });
        return () => {
            active = false;
        };
    }, [activePeerId]);

    useEffect(() => {
        if (!activeGroup || !convKey) return;
        const key = convKey;
        let active = true;
        void fetchRemoteMessages(key).then((list) => {
            if (!active || convKeyRef.current !== key) return;
            if (!list) {
                if (CHAT_API_BASE) toast.error("Could not load group messages");
                return;
            }
            syncRemotePeerMessages(key, list);
            setVersion((v) => v + 1);
        });
        return () => {
            active = false;
        };
    }, [activeGroup?.group_id, convKey]);

    // Every conversation key (used for disappearing-message cleanup)
    const allKeys = useMemo(
        () => [...groups.map((g) => `group_${g.group_id}`), ...otherUsers.map((u) => dmKey(me.suid, u.suid))],
        [groups, otherUsers, me.suid]
    );

    // Light maintenance every 30s: purge expired messages, refresh timers (mute / disappearing)
    useEffect(() => {
        const run = () => {
            const t = Date.now();
            allKeys.forEach((k) => purgeExpired(k, t));
            setNow(t);
        };
        const id = window.setInterval(run, 30000);
        return () => window.clearInterval(id);
    }, [allKeys]);


    // Chat theme + overlays reset for the opened conversation
    useEffect(() => {
        const timer = window.setTimeout(() => {
            setThemePickerOpen(false);
            setInfoOpen(false);
            setInfoView("main");
            setDialog(null);
            setLightbox(null);
            setMediaTab("media");
            setMediaScope("chat");
            if (!convKey) {
                setThemeConversationKey(null);
                setChatThemeId(DEFAULT_CHAT_THEME_ID);
                setApplyThemeToAll(false);
                return;
            }

            const preference = resolveStoredChatTheme(convKey);
            setThemeConversationKey(convKey);
            setChatThemeId(preference.id);
            setApplyThemeToAll(preference.applyToAll);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [convKey]);

    // Mark the open conversation as read whenever it changes / receives messages
    useEffect(() => {
        if (!convKey) return;
        markRead(convKey);
        setVersion((v) => v + 1);
    }, [convKey, messages.length]);

    // Scroll only when needed: on open, when I send, or when the user is already near the bottom
    useEffect(() => {
        const el = messagesRef.current;
        if (!el) return;
        const first = lastScrollConv.current !== convKey;
        lastScrollConv.current = convKey;
        const last = messages[messages.length - 1];
        const lastMine = !!last && last.sender_suid === me.suid;
        if (first || lastMine || nearBottomRef.current) {
            el.scrollTo({ top: el.scrollHeight, behavior: first ? "auto" : "smooth" });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages.length, convKey]);

    // Keep the scroll position when older messages are prepended
    useLayoutEffect(() => {
        const el = messagesRef.current;
        if (el && prependRef.current !== null) {
            el.scrollTop = el.scrollHeight - prependRef.current;
            prependRef.current = null;
        }
    }, [visibleCount]);

    const msg = useMessageActions({
        convKey, me, canSend, shared, meAdmin,
        isGroup: !!activeGroup,
        messages, groups, otherUsers, membersOf,
        activeMembers, activePeer, version, bump,
    });

    const onMessagesScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    }, []);

    const loadEarlier = () => {
        const el = messagesRef.current;
        if (el) prependRef.current = el.scrollHeight - el.scrollTop;
        const oldest = messages.find((message) => /^\d+$/.test(message.id));
        if (activeGroup && oldest) {
            void fetchRemoteMessages(convKey ?? "", String(oldest.id), PAGE_SIZE).then((list) => {
                if (!list) return;
                syncRemotePeerMessages(convKey ?? "", list);
                setVisibleCount((c) => c + PAGE_SIZE);
                setVersion((v) => v + 1);
            });
        } else {
            setVisibleCount((c) => c + PAGE_SIZE);
        }
    };

    const sendRemoteText = useCallback(async (
        key: string,
        text: string,
        clientId: string,
        peerId: string | null,
        attachment?: UploadedChatAttachment
    ): Promise<boolean> => {
        const requestKey = `${key}:${clientId}`;
        if (sendingClientsRef.current.has(requestKey)) return false;
        const local = loadMessages(key).find((message) => message.client_id === clientId || message.id === clientId);
        if (!local) return false;
        sendingClientsRef.current.add(requestKey);
        try {
            if (!saveMessage({ ...local, deliveryStatus: "pending" }, true)) {
                toast.error("Message could not be saved for sending");
                return false;
            }
            setVersion((v) => v + 1);
            let response: { conversation_id?: string | number } | null = null;
            let remoteMessage: ChatMessage | null = null;
            if (peerId) {
                response = await sendDirectMessage(peerId, text, clientId, attachment);
                if (response) remoteMessage = toMessage(key, response);
            } else {
                remoteMessage = await postRemoteMessage(key, text, clientId, attachment);
            }
            if (!remoteMessage) {
                const current = loadMessages(key).find((message) => message.client_id === clientId || message.id === clientId);
                if (current?.deliveryStatus === "sent") return true;
                if (current) saveMessage({ ...current, deliveryStatus: "failed" }, true);
                setVersion((v) => v + 1);
                toast.error("Message was not sent. Retry from the message.");
                return false;
            }

            saveMessage({
                ...remoteMessage,
                conv_key: key,
                sender_suid: me.suid,
                sender_name: me.name,
                text: remoteMessage.text || text,
                client_id: remoteMessage.client_id || clientId,
                deliveryStatus: "sent",
            }, true);

            if (peerId) {
                setServerConvs((prev) => {
                    const next = new Map(prev);
                    const current = next.get(peerId);
                    const conversationId = response?.conversation_id;
                    next.set(peerId, {
                        preview: text,
                        lastTime: remoteMessage.time,
                        unread: 0,
                        ...(conversationId != null
                            ? { conversationId: String(conversationId) }
                            : current?.conversationId
                                ? { conversationId: current.conversationId }
                                : {}),
                    });
                    return next;
                });
            } else {
                const history = await fetchRemoteMessages(key);
                if (history) {
                    syncRemotePeerMessages(key, history);
                }
            }
            setVersion((v) => v + 1);
            return true;
        } finally {
            sendingClientsRef.current.delete(requestKey);
        }
    }, [me.name, me.suid]);

    const retryMessage = useCallback(async (message: ChatMessage) => {
        if (
            !canSend ||
            (isStudent && activePeerId !== null) ||
            message.deliveryStatus !== "failed" ||
            message.conv_key !== convKey
        ) return;
        const clientId = message.client_id || message.id;
        const peerId = activePeerId && dmKey(me.suid, activePeerId) === message.conv_key ? activePeerId : null;
        if (message.file) {
            const file = pendingUploadFilesRef.current.get(message.id);
            if (!file) {
                toast.error("The original file is no longer available. Send it again.");
                return;
            }
            let kind = uploadConfig ? getChatUploadKind(file.name, uploadConfig) : null;
            if (!kind) {
                if (file.type.startsWith("image/")) kind = "image";
                else if (file.type.startsWith("video/")) kind = "video";
                else if (file.type.startsWith("audio/")) kind = "audio";
                else kind = "document";
            }
            const signature = await requestChatUploadSignature(kind, file, activeChatGroup?.id);
            if (!signature) {
                toast.error("File upload could not be authorized. Retry again.");
                return;
            }
            try {
                const attachment = await uploadChatFile(signature, file, () => undefined);
                const sent = await sendRemoteText(message.conv_key, message.text, clientId, peerId, attachment);
                if (sent) pendingUploadFilesRef.current.delete(message.id);
            } catch {
                toast.error("File upload failed. Retry again.");
            }
            return;
        }
        await sendRemoteText(message.conv_key, message.text, clientId, peerId);
    }, [activePeerId, canSend, convKey, isStudent, me.suid, sendRemoteText, uploadConfig]);

    // Photo viewer: left / right arrow keys
    useEffect(() => {
        if (!lightboxOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "ArrowLeft") setLightbox((l) => (l && l.index > 0 ? { ...l, index: l.index - 1 } : l));
            else if (e.key === "ArrowRight") setLightbox((l) => (l && l.index < l.items.length - 1 ? { ...l, index: l.index + 1 } : l));
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [lightboxOpen]);

    /* ------------------------------ Conversation List ------------------------------ */
    const conversations = useMemo<ConvItem[]>(() => {
        void version;
        const build = (
            key: string,
            kind: "group" | "dm",
            id: string,
            title: string,
            avatar: string | undefined,
            isSuper: boolean
        ): ConvItem | null => {
            const cMeta = getMeta(me.suid, key);
            const list = getVisibleMessagesShared(key, me.suid, now);
            const serverInfo = kind === "dm" ? serverConvs.get(id) : null;
            if (isStudent && kind === "dm" && !list.length && !cMeta.keep && !serverInfo) return null;
            const last = list.reduce<ChatMessage | null>(
                (latest, message) => !latest || Date.parse(message.time) > Date.parse(latest.time) ? message : latest,
                null
            );
            const lastRead = getLastRead(key);
            let unread =
                key === convKey && key.startsWith("dm_")
                    ? 0
                    : list.filter((m) => m.sender_suid !== me.suid && Date.parse(m.time) > lastRead).length;
            if (key !== convKey && unread === 0 && serverInfo?.unread) {
                unread = serverInfo.unread;
            }
            let preview = serverInfo?.preview || "No messages yet";
            let lastTime = serverInfo?.lastTime ? Date.parse(serverInfo.lastTime) : 0;
            if (last) {
                const mine = last.sender_suid === me.suid;
                const body = last.deleted ? "🚫 This message was deleted" : (last.file ? `${isImageMime(last.file.mime) ? "📷" : "📄"} ${last.text || (isImageMime(last.file.mime) ? "Photo" : last.file.name)}` : last.text);
                if (kind === "group") preview = `${mine ? "You" : last.sender_name}: ${body}`;
                else preview = mine ? `You: ${body}` : body;
                lastTime = Date.parse(last.time);
            }
            return {
                key,
                kind,
                id,
                title,
                avatar,
                isSuper,
                preview,
                lastTime,
                lastMine: !!last && last.sender_suid === me.suid,
                unread,
                muted: (cMeta.mutedUntil === -1 || cMeta.mutedUntil > now),
            };
        };

        const items: ConvItem[] = [];
        groups.forEach((g) => {
            const item = build(`group_${g.group_id}`, "group", String(g.group_id), g.group_name, undefined, false);
            if (item) items.push(item);
        });
        otherUsers.forEach((u) => {
            const item = build(dmKey(me.suid, u.suid), "dm", u.suid, u.name, u.avatar, u.isSuper);
            if (item) items.push(item);
        });

        return items.sort((a, b) => b.lastTime - a.lastTime || a.title.localeCompare(b.title));
    }, [groups, otherUsers, me.suid, serverConvs, version, now, convKey, isStudent]);

    // Toast for new messages that arrive in other (not muted) conversations
    useEffect(() => {
        conversations.forEach((c) => {
            if (c.lastTime <= sessionStart) return;
            if ((toastedRef.current.get(c.key) ?? 0) >= c.lastTime) return;
            toastedRef.current.set(c.key, c.lastTime);
            if (c.key !== convKey && !c.lastMine && !c.muted) toast(c.title, { description: c.preview });
        });
    }, [conversations, convKey, sessionStart]);

    const unreadChats = useMemo(() => conversations.filter((c) => c.unread > 0).length, [conversations]);

    /* ------------------------------ Media, links and docs ------------------------------ */
    const chatBuckets = useMemo<MediaBuckets>(
        () => (convKey ? buildBuckets([{ key: convKey, title: chatTitle, list: messages }]) : EMPTY_BUCKETS),
        [convKey, chatTitle, messages]
    );

    const buckets = useMemo<MediaBuckets>(() => {
        if (mediaScope !== "all" || !infoOpen || infoView !== "media") return chatBuckets;
        return buildBuckets(
            conversations.map((c) => ({ key: c.key, title: c.title, list: getVisibleMessagesShared(c.key, me.suid, now) }))
        );
    }, [mediaScope, infoOpen, infoView, chatBuckets, conversations, me.suid, now]);

    const mediaTotal = chatBuckets.media.length + chatBuckets.docs.length + chatBuckets.links.length;

    const q = search.trim().toLowerCase();

    const visibleConversations = useMemo(() => {
        return conversations.filter((c) => {
            if (filter === "unread" && c.unread === 0) return false;
            if (filter === "groups" && c.kind !== "group") return false;
            if (
                q &&
                !c.title.toLowerCase().includes(q) &&
                !c.id.toLowerCase().includes(q) &&
                !(userBySuid.get(c.id)?.role_code || "").toLowerCase().includes(q)
            ) return false;
            return true;
        });
    }, [conversations, filter, q, userBySuid]);

    const listConversations = useMemo(
        () => visibleConversations.map((c) => (typing.labels[c.key] ? { ...c, preview: typing.labels[c.key] } : c)),
        [visibleConversations, typing.labels]
    );

    // While searching (All tab), also surface people you haven't chatted with yet
    const suggestedPeople = useMemo(() => {
        if (!q || filter !== "all") return [];
        const existing = new Set(conversations.filter((c) => c.kind === "dm").map((c) => c.id));
        return otherUsers.filter(
            (u) => !existing.has(u.suid) && (u.name.toLowerCase().includes(q) || (u.role_code || "").toLowerCase().includes(q))
        );
    }, [q, filter, conversations, otherUsers]);

    /* ------------------------------ Actions ------------------------------ */
    const resetOverlays = useCallback(() => {
        setThemePickerOpen(false);
        setInfoOpen(false);
        setInfoView("main");
        setDialog(null);
        setLightbox(null);
        setMediaTab("media");
        setMediaScope("chat");
    }, []);

    const openGroupChat = (groupId: number) => {
        if (!convKey && window.matchMedia("(max-width: 767px)").matches) pushCommunityHistory("chat");
        setActiveGroupId(groupId);
        setActivePeerId(null);
        resetOverlays();
        setNewOpen(false);
        setVisibleCount(PAGE_SIZE);
    };

    const openDirectChat = (peerId: string) => {
        if (!peerId || peerId === me.suid) return;
        if (isStudent) {
            toast.error("Students are only allowed to chat within assigned groups.");
            return;
        }

        if (!directory.some((u) => u.suid === peerId)) {
            setCustomPeers((prev) => {
                if (prev.has(peerId)) return prev;
                const next = new Map(prev);
                next.set(peerId, {
                    suid: peerId,
                    name: `User #${peerId}`,
                    avatar: undefined,
                    role_code: "User",
                    isSuper: false,
                });
                return next;
            });

            void lookupUserBySuid(peerId).then((user) => {
                if (user) {
                    setCustomPeers((prev) => {
                        const next = new Map(prev);
                        next.set(peerId, {
                            suid: String(user.suid),
                            name: user.name,
                            avatar: user.avatar || undefined,
                            role_code: user.role_code || "User",
                            isSuper: isSuperRole(user.role_code),
                        });
                        return next;
                    });
                    setVersion((v) => v + 1);
                }
            }).catch(() => { });
        }

        setActivePeerId(peerId);
        setActiveGroupId(null);
        resetOverlays();
        setNewOpen(false);
        setNewSearch("");
        setVisibleCount(PAGE_SIZE);
    };

    // Deep link from notification: /dashboard/community?peerId=xxx opens that chat directly
    useEffect(() => {
        const peerIdParam = searchParams.get("peerId");
        if (peerIdParam && peerIdParam !== me.suid) {
            setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.delete("peerId");
                return next;
            }, { replace: true });
            if (!isStudent) openDirectChat(peerIdParam);
        }
    }, [searchParams, me.suid, isStudent, setSearchParams]);

    const clearActiveChat = useCallback(() => {
        resetOverlays();
        setActiveGroupId(null);
        setActivePeerId(null);
    }, [resetOverlays]);

    const closeChat = () => {
        if (convKey && window.matchMedia("(max-width: 767px)").matches) {
            window.history.back();
            return;
        }
        clearActiveChat();
    };

    const infoBack = (v: InfoView): InfoView => (v === "admins" ? "permissions" : "main");

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            if (lightbox) setLightbox(null);
            else if (dialog) setDialog(null);
            else if (themePickerOpen) setThemePickerOpen(false);
            else if (newOpen) setNewOpen(false);
            else if (infoOpen) {
                if (infoView !== "main") setInfoView(infoBack(infoView));
                else setInfoOpen(false);
            } else if (convKey) closeChat();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lightbox, dialog, themePickerOpen, newOpen, infoOpen, infoView, convKey]);

    useEffect(() => {
        const onPopState = () => {
            if (!window.matchMedia("(max-width: 767px)").matches) return;
            if (lightbox) {
                setLightbox(null);
                return;
            }
            if (dialog) {
                setDialog(null);
                return;
            }
            if (themePickerOpen) {
                setThemePickerOpen(false);
                return;
            }
            if (newOpen) {
                setNewOpen(false);
                return;
            }
            if (infoOpen) {
                if (infoView !== "main") setInfoView(infoBack(infoView));
                else setInfoOpen(false);
                return;
            }
            if (convKey) {
                clearActiveChat();
            }
        };
        window.addEventListener("popstate", onPopState);
        return () => window.removeEventListener("popstate", onPopState);
    }, [clearActiveChat, convKey, dialog, infoOpen, infoView, lightbox, newOpen, themePickerOpen]);

    const sendMessage = useCallback(
        async (text: string, files: File[] = []): Promise<boolean> => {
            if (!convKey || !canSend) return false;
            if (activePeerId && isStudent) {
                toast.error("Students are only allowed to chat within assigned groups.");
                return false;
            }
            const key = convKey;
            stopTyping();
            const clientId = generateUUID();

            /* ---- text only ---- */
            if (!files.length) {
                if (!text) return false;
                const replyRef = msg.buildReplyRef();
                const ok = saveMessage({
                    id: clientId,
                    client_id: clientId,
                    conv_key: key,
                    sender_suid: me.suid,
                    sender_name: me.name,
                    text,
                    time: new Date().toISOString(),
                    deliveryStatus: "pending",
                    ...(replyRef ? { replyTo: replyRef } : {}),
                });
                if (!ok) return false;
                markRead(key);
                msg.setReplyTarget(null);

                await sendRemoteText(key, text, clientId, activePeerId);
                return true;
            }

            /* ---- photos / documents ---- */
            let caption = text;
            let sent = 0;
            for (const f of files) {
                try {
                    let kind = uploadConfig ? getChatUploadKind(f.name, uploadConfig) : null;
                    if (!kind) {
                        if (f.type.startsWith("image/")) kind = "image";
                        else if (f.type.startsWith("video/")) kind = "video";
                        else if (f.type.startsWith("audio/")) kind = "audio";
                        else kind = "document";
                    }
                    const limit = uploadConfig?.limits[kind] ??
                        (kind === "image" ? 20 * 1024 * 1024 :
                            kind === "video" ? 100 * 1024 * 1024 :
                                kind === "audio" ? 10 * 1024 * 1024 : 40 * 1024 * 1024);
                    if (f.size > limit) {
                        toast.error(`"${f.name}" is too large`);
                        continue;
                    }
                    const id = generateUUID();
                    pendingUploadFilesRef.current.set(id, f);
                    const signature = await requestChatUploadSignature(kind, f, activeChatGroup?.id);
                    if (!signature) {
                        toast.error(`"${f.name}" could not be authorized for upload`);
                        continue;
                    }
                    const attachment = await uploadChatFile(signature, f, () => undefined);
                    const ok = saveMessage(
                        {
                            id,
                            client_id: id,
                            conv_key: key,
                            sender_suid: me.suid,
                            sender_name: me.name,
                            text: caption,
                            time: new Date().toISOString(),
                            deliveryStatus: "pending",
                            file: {
                                name: f.name,
                                size: f.size,
                                mime: f.type || "application/octet-stream",
                                kind,
                            },
                        },
                        true
                    );
                    if (!ok) {
                        toast.error(`"${f.name}" could not be saved`);
                        continue;
                    }
                    setVersion((v) => v + 1);
                    const sentMessage = await sendRemoteText(key, caption, id, activePeerId, attachment);
                    if (!sentMessage) continue;
                    pendingUploadFilesRef.current.delete(id);
                    caption = "";
                    sent++;
                    markRead(key);
                    setVersion((v) => v + 1);
                } catch {
                    toast.error(`"${f.name}" could not be read`);
                }
            }
            return sent > 0;
        },
        [convKey, canSend, me.suid, me.name, activePeerId, isStudent, msg, stopTyping, sendRemoteText]
    );

    const updateMeta = (patch: Partial<ConvMeta>) => {
        if (!convKey) return;
        writeJson(metaKey(me.suid, convKey), { ...getMeta(me.suid, convKey), ...patch });
        bump();
    };

    const toggleStar = useCallback(
        (id: string) => {
            if (!convKey) return;
            const cur = getMeta(me.suid, convKey);
            const has = cur.starred.includes(id);
            writeJson(metaKey(me.suid, convKey), {
                ...cur,
                starred: has ? cur.starred.filter((x) => x !== id) : [...cur.starred, id],
            });
            setVersion((v) => v + 1);
        },
        [convKey, me.suid]
    );

    const downloadAttachment = useCallback((m: ChatMessage) => {
        if (!m.file) return;
        if (shared.advPrivacy) {
            toast.error("Downloading is blocked while Advanced chat privacy is on");
            return;
        }
        if (m.file.url) {
            const a = document.createElement("a");
            a.href = m.file.url;
            a.download = safeFileName(m.file.name);
            a.target = "_blank";
            a.rel = "noopener";
            document.body.appendChild(a);
            a.click();
            a.remove();
            return;
        }
        const data = loadFileData(m.id);
        if (!data) {
            toast.error("This file is no longer available");
            return;
        }
        const a = document.createElement("a");
        a.href = data;
        a.download = safeFileName(m.file.name);
        document.body.appendChild(a);
        a.click();
        a.remove();
    }, [shared.advPrivacy]);

    const openMediaFromChat = useCallback(
        (id: string, customList?: MediaItem[]) => {
            if (!convKey) return;
            const items: MediaItem[] =
                customList ??
                messagesLive.current
                    .filter((m) => m.file && isImageMime(m.file.mime))
                    .map((m) => ({ msg: m, convKey, chat: chatTitle }));
            const index = items.findIndex((it) => it.msg.id === id);
            if (index >= 0) setLightbox({ items, index });
        },
        [convKey, chatTitle]
    );

    const applyMute = (choice: "off" | (typeof MUTE_OPTIONS)[number]["id"]) => {
        const opt = MUTE_OPTIONS.find((o) => o.id === choice);
        const until = !opt ? 0 : opt.ms === -1 ? -1 : Date.now() + opt.ms;
        updateMeta({ mutedUntil: until, muteChoice: opt ? opt.id : "" });
        setDialog(null);
        toast.success(until === 0 ? "Notifications turned on" : "Notifications muted");
    };

    const applyTtl = (ms: number) => {
        if (!canEditSettings) {
            toast.error("Only admins can change this setting");
            setDialog(null);
            return;
        }
        void (async () => {
            if (activeChatGroup) {
                const group = await patchChatGroup(activeChatGroup.id, { ttl_ms: ms || null });
                if (group) setActiveChatGroup(group);
                else toast.error("Could not update disappearing messages");
            } else if (activePeer) {
                const settings = await patchDmChatSettings(activePeer.suid, { ttl_ms: ms || null });
                if (settings) setDmSettings(settings);
                else toast.error("Could not update disappearing messages");
            }
        })();
        setDialog(null);
        toast.success(ms ? `Disappearing messages: ${ttlLabel(ms)}` : "Disappearing messages turned off");
    };

    const togglePrivacy = () => {
        if (!canEditSettings) {
            toast.error("Only admins can change this setting");
            return;
        }
        const next = !shared.advPrivacy;
        void (async () => {
            if (activeChatGroup) {
                const group = await patchChatGroup(activeChatGroup.id, { advanced_privacy: next });
                if (group) setActiveChatGroup(group);
                else toast.error("Could not update Advanced chat privacy");
            } else if (activePeer) {
                const settings = await patchDmChatSettings(activePeer.suid, { advanced_privacy: next });
                if (settings) setDmSettings(settings);
                else toast.error("Could not update Advanced chat privacy");
            }
        })();
        toast.success(next ? "Advanced chat privacy turned on" : "Advanced chat privacy turned off");
    };

    const exportChat = () => {
        if (shared.advPrivacy) {
            toast.error("Export is blocked while Advanced chat privacy is on");
            return;
        }
        if (!messages.length) {
            toast.info("There are no messages to export");
            return;
        }
        downloadText(`${safeFileName(`Gurukul chat with ${chatTitle}`)}.txt`, buildExportText(messages));
        toast.success("Chat exported");
    };

    const clearChat = () => {
        updateMeta({ clearedAt: Date.now(), starred: [], keep: true });
        setDialog(null);
        setInfoOpen(false);
        setInfoView("main");
        toast.success("Chat cleared");
    };

    const deleteChat = () => {
        updateMeta({ clearedAt: Date.now(), starred: [], keep: false });
        clearActiveChat();
        toast.success("Chat deleted");
    };

    const setPermission = (patch: Partial<SharedSettings>) => {
        if (!meAdmin || !activeChatGroup) {
            toast.error("Only admins can change group permissions");
            return;
        }
        const settingsPatch: ChatGroupSettingsPatch = {};
        if (patch.onlyAdminsSend !== undefined) settingsPatch.send_messages = patch.onlyAdminsSend ? "admins" : "everyone";
        if (patch.membersEditSettings !== undefined) settingsPatch.edit_settings = patch.membersEditSettings ? "everyone" : "admins";
        if (patch.membersAdd !== undefined) settingsPatch.add_members = patch.membersAdd ? "everyone" : "admins";
        if (patch.membersInvite !== undefined) settingsPatch.share_invite = patch.membersInvite ? "everyone" : "admins";
        if (patch.sendHistory !== undefined) settingsPatch.send_history = patch.sendHistory ? "everyone" : "admins";
        if (patch.approveNew !== undefined) settingsPatch.approve_new = patch.approveNew;
        const previous = activeChatGroup;
        void patchChatGroupSettings(activeChatGroup.id, settingsPatch).then((group) => {
            if (group) {
                setActiveChatGroup(group);
            } else {
                setActiveChatGroup(previous);
                toast.error("Could not update group permissions");
                void fetchChatGroup(previous.id).then((fresh) => {
                    if (fresh) setActiveChatGroup(fresh);
                });
            }
        });
    };

    const toggleAdmin = (suid: string) => {
        if (!meAdmin || !activeChatGroup) {
            toast.error("Only admins can edit group admins");
            return;
        }
        const member = activeChatGroup.members.find((item) => item.suid === suid);
        if (!member) return;
        void setChatGroupAdmin(activeChatGroup.id, suid, !member.is_admin).then((group) => {
            if (group) setActiveChatGroup(group);
            else {
                toast.error("Could not update group admin");
                void fetchChatGroup(activeChatGroup.id).then((fresh) => {
                    if (fresh) setActiveChatGroup(fresh);
                });
            }
        });
    };

    const addMembersToGroup = (ids: string[], fromPending = false) => {
        if (!convKey || !activeChatGroup || !ids.length) return;
        if (!fromPending && !canAdd) {
            toast.error("You don't have permission to add members");
            return;
        }
        void addChatGroupMembers(activeChatGroup.id, ids).then((group) => {
            if (group) {
                setActiveChatGroup(group);
                toast.success(`${ids.length} member${ids.length === 1 ? "" : "s"} added`);
            } else {
                toast.error("Could not add group members");
                void fetchChatGroup(activeChatGroup.id).then((fresh) => {
                    if (fresh) setActiveChatGroup(fresh);
                });
            }
        });
    };

    const acceptRequest = (suid: string) => {
        if (!activeChatGroup) return;
        void decideChatGroupRequest(activeChatGroup.id, suid, true).then((group) => {
            if (group) {
                setActiveChatGroup(group);
                setPendingRequests((current) => current.filter((request) => request.suid !== suid));
                toast.success("Request approved");
            } else toast.error("Could not approve request");
        });
    };

    const rejectRequest = (suid: string) => {
        if (!activeChatGroup) return;
        void decideChatGroupRequest(activeChatGroup.id, suid, false).then((group) => {
            if (group) {
                setActiveChatGroup(group);
                setPendingRequests((current) => current.filter((request) => request.suid !== suid));
                toast.success("Request rejected");
            } else toast.error("Could not reject request");
        });
    };

    const confirmAddMembers = () => {
        if (!addSel.length) return;
        addMembersToGroup(addSel);
        setAddSel([]);
        setAddQuery("");
        setInfoView("main");
    };

    const editGroupName = () => {
        if (!activeChatGroup || !canEditSettings) {
            toast.error("Only admins or permitted members can edit group settings");
            return;
        }
        const name = window.prompt("Group name", activeChatGroup.name)?.trim();
        if (!name || name === activeChatGroup.name) return;
        void patchChatGroup(activeChatGroup.id, { name }).then((group) => {
            if (group) setActiveChatGroup(group);
            else toast.error("Could not update the group name");
        });
    };

    const editGroupPhoto = async (file: File) => {
        if (!activeChatGroup || !canEditSettings) {
            toast.error("Only admins or permitted members can edit group settings");
            return;
        }
        if (!file.type.startsWith("image/")) {
            toast.error("Choose an image file");
            return;
        }
        const signature = await requestChatUploadSignature("image", file, activeChatGroup.id);
        if (!signature) {
            toast.error("Could not authorize the photo upload");
            return;
        }
        try {
            const attachment = await uploadChatFile(signature, file, () => undefined);
            const group = await patchChatGroup(activeChatGroup.id, { avatar: attachment });
            if (group) setActiveChatGroup(group);
            else toast.error("Could not update the group photo");
        } catch {
            toast.error("Could not upload the group photo");
        }
    };

    const editGroupDescription = () => {
        if (!activeChatGroup || !canEditSettings) {
            toast.error("Only admins or permitted members can edit group settings");
            return;
        }
        const description = window.prompt("Group description", activeChatGroup.description ?? "")?.trim();
        if (description === undefined || description === (activeChatGroup.description ?? "")) return;
        void patchChatGroup(activeChatGroup.id, { description: description || null }).then((group) => {
            if (group) setActiveChatGroup(group);
            else toast.error("Could not update the group description");
        });
    };

    const removeMember = (suid: string) => {
        if (!activeChatGroup || !meAdmin) return;
        if (!window.confirm("Remove this member from the group?")) return;
        void removeChatGroupMember(activeChatGroup.id, suid).then((group) => {
            if (group) {
                setActiveChatGroup(group);
                toast.success("Member removed");
            } else {
                toast.error("Could not remove member");
                void fetchChatGroup(activeChatGroup.id).then((fresh) => {
                    if (fresh) setActiveChatGroup(fresh);
                });
            }
        });
    };

    const leaveGroup = () => {
        if (!activeChatGroup) return;
        void leaveChatGroup(activeChatGroup.id).then((group) => {
            if (group) {
                setActiveGroupId(null);
                setActiveChatGroup(null);
                setGroups((current) => current.filter((item) => item.group_id !== activeChatGroup.id));
                toast.success("You left the group");
            } else toast.error("Could not leave the group");
        });
    };

    const copyInviteLink = async () => {
        if (!activeChatGroup || !canInvite) return;
        const token = await fetchChatInvite(activeChatGroup.id);
        if (!token) {
            toast.error("Could not create an invite link");
            return;
        }
        const url = `${window.location.origin}${window.location.pathname}?${INVITE_PARAM}=${encodeURIComponent(token)}`;
        try {
            await navigator.clipboard.writeText(url);
            toast.success("Invite link copied");
        } catch {
            window.prompt("Copy this invite link", url);
        }
    };

    // Someone opened an invite link: ?gkjoin=<token>
    useEffect(() => {
        if (loading || joinHandled.current) return;
        joinHandled.current = true;
        let token: string | null = null;
        try {
            token = new URLSearchParams(window.location.search).get(INVITE_PARAM);
        } catch {
            token = null;
        }
        if (!token) return;
        const clean = () => {
            try {
                const u = new URL(window.location.href);
                u.searchParams.delete(INVITE_PARAM);
                window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
            } catch {
                /* ignore */
            }
        };

        (async () => {
            const result = await joinChatInvite(token);
            clean();
            if (!result) {
                toast.error("This invite link is not valid");
                return;
            }
            if (result.status === "pending") {
                toast.success("Request sent. An admin needs to approve it.");
                return;
            }
            toast.success("You joined the group");
            fetchGroups();
            openGroupChat(result.group_id);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading]);

    const jumpToMessage = (id: string) => {
        const idx = messages.findIndex((m) => m.id === id);
        if (idx < 0) return;
        const needed = messages.length - idx;
        if (needed > visibleCount) setVisibleCount(needed + 20);
        setInfoOpen(false);
        setInfoView("main");
        setHighlightId(id);
        window.setTimeout(() => {
            const cont = messagesRef.current;
            const el = cont?.querySelector<HTMLElement>(`[data-mid="${CSS.escape(id)}"]`);
            if (cont && el) {
                const c = cont.getBoundingClientRect();
                const r = el.getBoundingClientRect();
                cont.scrollTo({
                    top: cont.scrollTop + (r.top - c.top) - cont.clientHeight / 2 + r.height / 2,
                    behavior: "smooth",
                });
            }
        }, 80);
        window.setTimeout(() => setHighlightId(null), 1800);
    };

    const persistChatTheme = (id: string, applyToAllSetting: boolean) => {
        if (!convKey) return;
        if (applyToAllSetting) {
            if (saveChatThemeValue(CHAT_THEME_DEFAULT_KEY, id)) {
                removeChatThemeValue(chatThemeStorageKey(convKey));
            }
        } else {
            saveChatThemeValue(chatThemeStorageKey(convKey), id);
        }
    };

    const candidates = useMemo(() => {
        const have = new Set(activeMembers.map((m) => String(m.suid)));
        const aq = addQuery.trim().toLowerCase();
        return otherUsers.filter(
            (u) => !have.has(u.suid) && (!aq || u.name.toLowerCase().includes(aq) || (u.role_code || "").toLowerCase().includes(aq))
        );
    }, [activeMembers, addQuery, otherUsers]);

    return (
        <div
            className={`flex h-full min-h-0 w-full overflow-hidden rounded-3xl border transition-colors duration-500 md:h-[calc(100vh-9rem)] md:min-h-130
            ${theme
                    ? "border-slate-700/80 bg-[#0B1120] text-slate-200 shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
                    : "border-slate-200 bg-white text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.1)]"
                }`}
        >
            <ChatArea
                dark={theme}
                isStudent={isStudent}
                onlineUsers={onlineUsers}
                convKey={convKey}
                activeGroup={activeGroup}
                activeChatGroup={activeChatGroup}
                activePeer={activePeer}
                chatTitle={chatTitle}
                groupsOfUser={groupsOfUser}
                activeMembers={activeMembers}
                themeConversationKey={themeConversationKey}
                chatThemeId={chatThemeId}
                applyThemeToAll={applyThemeToAll}
                now={now}
                msg={msg}
                meta={meta}
                shared={shared}
                messages={messages}
                typingEntries={typing.typingNow}
                typingLabel={typingLabel(!!activeGroup, typing.typingNow)}
                onComposerInput={typing.notify}
                onComposerStop={typing.stop}
                rows={rows}
                starredSet={starredSet}
                starredMessages={starredMessages}
                highlightId={highlightId}
                hasEarlier={hasEarlier}
                canSend={canSend}
                adminBlocked={adminBlocked}
                canEditSettings={canEditSettings}
                canAdd={canAdd}
                canInvite={canInvite}
                meAdmin={meAdmin}
                me={me}
                messagesRef={messagesRef}
                infoOpen={infoOpen}
                infoView={infoView}
                dialog={dialog}
                themePickerOpen={themePickerOpen}
                mediaTab={mediaTab}
                mediaScope={mediaScope}
                mediaTotal={mediaTotal}
                buckets={buckets}
                lightbox={lightbox}
                avatarBySuid={avatarBySuid}
                candidates={candidates}
                addQuery={addQuery}
                setAddQuery={setAddQuery}
                addSel={addSel}
                setAddSel={setAddSel}
                directory={directory}
                setInfoOpen={setInfoOpen}
                setInfoView={setInfoView}
                setDialog={setDialog}
                setThemePickerOpen={setThemePickerOpen}
                setMediaTab={setMediaTab}
                setMediaScope={setMediaScope}
                setChatThemeId={setChatThemeId}
                setApplyThemeToAll={setApplyThemeToAll}
                onCloseChat={closeChat}
                onNewMessageOpen={() => {
                    if (isStudent) return;
                    setNewOpen(true);
                }}
                onMessagesScroll={onMessagesScroll}
                onLoadEarlier={loadEarlier}
                onStar={toggleStar}
                onOpenMedia={openMediaFromChat}
                onDownload={downloadAttachment}
                onRetryMessage={retryMessage}
                onSend={sendMessage}
                uploadConfig={uploadConfig}
                onPersistChatTheme={persistChatTheme}
                onApplyMute={applyMute}
                onApplyTtl={applyTtl}
                onTogglePrivacy={togglePrivacy}
                onLeaveGroup={leaveGroup}
                onEditGroupName={editGroupName}
                onEditGroupDescription={editGroupDescription}
                onRemoveMember={removeMember}
                onEditGroupPhoto={editGroupPhoto}
                onExportChat={exportChat}
                onClearChat={clearChat}
                onDeleteChat={deleteChat}
                onSetPermission={setPermission}
                onToggleAdmin={toggleAdmin}
                onConfirmAddMembers={confirmAddMembers}
                onAcceptRequest={acceptRequest}
                onRejectRequest={rejectRequest}
                copyInviteLink={copyInviteLink}
                openDirectChat={openDirectChat}
                openGroupChat={openGroupChat}
                onJumpToMessage={jumpToMessage}
                onLightboxClose={() => setLightbox(null)}
                onLightboxGo={(d) => setLightbox((l) => (l ? { ...l, index: Math.min(l.items.length - 1, Math.max(0, l.index + d)) } : l))}
            />

            <ConversationList
                dark={theme}
                convKey={convKey}
                me={me}
                isStudent={isStudent}
                onlineUsers={onlineUsers}
                directory={directory}
                groups={groups}
                visibleConversations={listConversations}
                suggestedPeople={suggestedPeople}
                unreadChats={unreadChats}
                filter={filter}
                setFilter={setFilter}
                search={search}
                setSearch={setSearch}
                loading={loading}
                onOpenGroup={openGroupChat}
                onOpenDirect={openDirectChat}
                onOpenNewMessage={() => {
                    if (isStudent) return;
                    setNewOpen(true);
                }}
            />

            {!isStudent && (
                <NewChatModal
                    open={newOpen}
                    dark={theme}
                    otherUsers={otherUsers}
                    onlineUsers={onlineUsers}
                    newSearch={newSearch}
                    setNewSearch={setNewSearch}
                    onClose={() => setNewOpen(false)}
                    onSelectUser={(suid) => openDirectChat(suid)}
                />
            )}
        </div>
    );
}
