/* eslint-disable @typescript-eslint/no-explicit-any */
import { CHAT_API_BASE } from "../constants";
export { CHAT_API_BASE } from "../constants";
import type { AttachmentKind, ChatMessage, FileMeta } from "../types";

export type PeerReadMeta = {
    conversation_id: string;
    my_last_read_message_id: string | null;
    peer_last_read_message_id: string | null;
    peer_last_read_at: string | null;
};

export type ChatDirectoryUser = {
    suid: string;
    name: string;
    avatar: string | null;
    role_code: string;
};

export type ChatUploadConfig = {
    limits: Record<AttachmentKind, number>;
    extensions: Record<AttachmentKind, string[]>;
};

export type ChatUploadSignature = {
    upload_url: string;
    resource_type: string;
    api_key: string;
    fields: Record<string, string | number>;
};

export type UploadedChatAttachment = {
    public_id: string;
    version: number;
    signature: string;
    resource_type: string;
    format: string;
    bytes: number;
    width?: number;
    height?: number;
    duration?: number;
    original_filename?: string;
};

export type DirectMessageResponse = {
    id: string | number;
    conversation_id?: string | number;
    sender_id?: string | number;
    body?: string;
    client_id?: string;
    deleted?: boolean;
    created_at?: string;
    attachment?: unknown;
};

export type ChatGroupSettings = {
    add_members: "everyone" | "admins";
    share_invite: "everyone" | "admins";
    approve_new: boolean;
    send_messages: "everyone" | "admins";
    send_history: "everyone" | "admins";
    edit_settings: "everyone" | "admins";
};

export type ChatGroupMember = {
    suid: string;
    name: string;
    avatar: string | null;
    role_code: string;
    is_admin: boolean;
};

export type ChatGroupData = {
    id: number;
    name: string;
    description: string | null;
    avatar_url: string | null;
    created_by: string;
    my_role: "admin" | "member";
    settings: ChatGroupSettings;
    ttl_ms: number | null;
    advanced_privacy: boolean;
    admin_suids: string[];
    members: ChatGroupMember[];
    pending_count: number;
    can: {
        add_members: boolean;
        share_invite: boolean;
        send_messages: boolean;
        edit_settings: boolean;
    };
};

export type ChatPendingRequest = {
    suid: string;
    name: string;
    avatar: string | null;
    role_code: string;
    requested_at: string;
};

export type DmChatSettings = {
    ttl_ms: number | null;
    advanced_privacy: boolean;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const isAttachmentKind = (value: unknown): value is AttachmentKind =>
    value === "image" || value === "video" || value === "audio" || value === "document";

const toFileMeta = (value: unknown): FileMeta | undefined => {
    if (!isRecord(value) || typeof value.name !== "string" || typeof value.size !== "number") return undefined;
    const file: FileMeta = {
        name: value.name,
        size: value.size,
        mime: typeof value.mime === "string" ? value.mime : "application/octet-stream",
    };
    if (isAttachmentKind(value.kind)) file.kind = value.kind;
    if (typeof value.url === "string") file.url = value.url;
    if (typeof value.thumb_url === "string") file.thumb_url = value.thumb_url;
    if (typeof value.width === "number") file.width = value.width;
    if (typeof value.height === "number") file.height = value.height;
    if (typeof value.duration === "number") file.duration = value.duration;
    return file;
};

const isUploadConfig = (value: unknown): value is ChatUploadConfig => {
    if (!isRecord(value) || !isRecord(value.limits) || !isRecord(value.extensions)) return false;
    const limits = value.limits;
    const extensions = value.extensions;
    const kinds: AttachmentKind[] = ["image", "video", "audio", "document"];
    return kinds.every((kind) =>
        typeof limits[kind] === "number" &&
        Number.isFinite(limits[kind]) &&
        Array.isArray(extensions[kind]) &&
        extensions[kind].every((extension: unknown) => typeof extension === "string")
    );
};

const isUploadSignature = (value: unknown): value is ChatUploadSignature =>
    isRecord(value) &&
    typeof value.upload_url === "string" &&
    typeof value.resource_type === "string" &&
    typeof value.api_key === "string" &&
    isRecord(value.fields) &&
    Object.values(value.fields).every((field) => typeof field === "string" || typeof field === "number");

const toUploadedChatAttachment = (value: unknown, fallbackName: string): UploadedChatAttachment | null => {
    if (
        !isRecord(value) ||
        typeof value.public_id !== "string" ||
        typeof value.version !== "number" ||
        typeof value.signature !== "string" ||
        typeof value.resource_type !== "string" ||
        typeof value.format !== "string" ||
        typeof value.bytes !== "number"
    ) {
        return null;
    }
    return {
        public_id: value.public_id,
        version: value.version,
        signature: value.signature,
        resource_type: value.resource_type,
        format: value.format,
        bytes: value.bytes,
        ...(typeof value.width === "number" ? { width: value.width } : {}),
        ...(typeof value.height === "number" ? { height: value.height } : {}),
        ...(typeof value.duration === "number" ? { duration: value.duration } : {}),
        original_filename: typeof value.original_filename === "string" ? value.original_filename : fallbackName,
    };
};

export const fetchChatUsers = async (): Promise<ChatDirectoryUser[] | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/users`, { credentials: "include" });
        if (!res.ok) return null;
        const json: unknown = await res.json();
        if (
            typeof json !== "object" ||
            json === null ||
            !("success" in json) ||
            json.success !== true ||
            !("data" in json) ||
            !Array.isArray(json.data)
        ) {
            return null;
        }
        return json.data.filter(
            (user): user is ChatDirectoryUser =>
                typeof user === "object" &&
                user !== null &&
                "suid" in user &&
                typeof user.suid === "string" &&
                "name" in user &&
                typeof user.name === "string" &&
                "avatar" in user &&
                (typeof user.avatar === "string" || user.avatar === null) &&
                "role_code" in user &&
                typeof user.role_code === "string"
        );
    } catch {
        return null;
    }
};

export const fetchChatUploadConfig = async (): Promise<ChatUploadConfig | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/uploads/config`, { credentials: "include" });
        if (!res.ok) return null;
        const json: unknown = await res.json();
        if (!isRecord(json) || json.success !== true || !isUploadConfig(json.data)) return null;
        return json.data;
    } catch {
        return null;
    }
};

export const getChatUploadKind = (name: string, config: ChatUploadConfig): AttachmentKind | null => {
    const extension = name.split(".").pop()?.trim().toLowerCase();
    if (!extension || extension === name.toLowerCase()) return null;
    const kinds: AttachmentKind[] = ["image", "video", "audio", "document"];
    return kinds.find((kind) =>
        config.extensions[kind].some((allowed) => allowed.replace(/^\./, "").toLowerCase() === extension)
    ) ?? null;
};

export const requestChatUploadSignature = async (
    kind: AttachmentKind,
    file: File,
    groupId?: number,
    signal?: AbortSignal
): Promise<ChatUploadSignature | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/uploads/sign`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                kind,
                name: file.name,
                size: file.size,
                ...(groupId !== undefined ? { group_id: groupId } : {}),
            }),
            signal,
        });
        if (!res.ok) return null;
        const json: unknown = await res.json();
        if (!isRecord(json) || json.success !== true || !isUploadSignature(json.data)) return null;
        return json.data;
    } catch {
        return null;
    }
};

export const uploadChatFile = (
    signature: ChatUploadSignature,
    file: File,
    onProgress: (progress: number) => void,
    signal?: AbortSignal
): Promise<UploadedChatAttachment> =>
    new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new DOMException("Upload cancelled", "AbortError"));
            return;
        }
        const form = new FormData();
        form.append("api_key", signature.api_key);
        Object.entries(signature.fields).forEach(([key, value]) => form.append(key, String(value)));
        form.append("file", file);

        const xhr = new XMLHttpRequest();
        const cleanup = () => signal?.removeEventListener("abort", abort);
        const abort = () => xhr.abort();
        xhr.open("POST", signature.upload_url);
        xhr.withCredentials = false;
        xhr.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
        });
        xhr.addEventListener("load", () => {
            cleanup();
            if (xhr.status < 200 || xhr.status >= 300) {
                reject(new Error("Cloudinary rejected the upload"));
                return;
            }
            let response: unknown;
            try {
                response = JSON.parse(xhr.responseText);
            } catch {
                reject(new Error("Cloudinary returned an invalid upload response"));
                return;
            }
            const attachment = toUploadedChatAttachment(response, file.name);
            if (!attachment || attachment.resource_type !== signature.resource_type) {
                reject(new Error("Cloudinary returned incomplete upload metadata"));
                return;
            }
            resolve(attachment);
        });
        xhr.addEventListener("error", () => {
            cleanup();
            reject(new Error("Cloudinary upload failed due to a network error"));
        });
        xhr.addEventListener("abort", () => {
            cleanup();
            reject(new DOMException("Upload cancelled", "AbortError"));
        });
        signal?.addEventListener("abort", abort, { once: true });
        xhr.send(form);
    });

export const pingChatPresence = async (): Promise<boolean> => {
    if (!CHAT_API_BASE) return false;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/presence/ping`, {
            method: "POST",
            credentials: "include",
        });
        if (!res.ok) return false;
        const json: unknown = await res.json();
        return typeof json === "object" && json !== null && "success" in json && json.success === true;
    } catch {
        return false;
    }
};

export const fetchChatPresence = async (): Promise<string[] | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/presence`, { credentials: "include" });
        if (!res.ok) return null;
        const json: unknown = await res.json();
        if (
            typeof json !== "object" ||
            json === null ||
            !("success" in json) ||
            json.success !== true ||
            !("data" in json) ||
            typeof json.data !== "object" ||
            json.data === null ||
            !("online" in json.data) ||
            !Array.isArray(json.data.online)
        ) {
            return null;
        }
        return json.data.online.filter((suid): suid is string => typeof suid === "string");
    } catch {
        return null;
    }
};

export const fetchChatGroup = async (groupId: number): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE || !Number.isFinite(groupId)) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}`, { credentials: "include" });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export const patchChatGroup = async (
    groupId: number,
    patch: {
        name?: string;
        description?: string | null;
        avatar?: UploadedChatAttachment | null;
        ttl_ms?: number | null;
        advanced_privacy?: boolean;
    }
): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE || !Number.isFinite(groupId)) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}`, {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export type ChatGroupSettingsPatch = Partial<ChatGroupSettings>;

export const patchChatGroupSettings = async (
    groupId: number,
    patch: ChatGroupSettingsPatch
): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE || !Number.isFinite(groupId)) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/settings`, {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export const setChatGroupAdmin = async (
    groupId: number,
    suid: string,
    isAdmin: boolean
): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE || !suid) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/admins/${encodeURIComponent(suid)}`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ is_admin: isAdmin }),
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export const addChatGroupMembers = async (groupId: number, suids: string[]): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE || suids.length === 0) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/members`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ suids }),
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export const removeChatGroupMember = async (groupId: number, suid: string): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE || !suid) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(suid)}`, {
            method: "DELETE",
            credentials: "include",
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export const leaveChatGroup = async (groupId: number): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/leave`, {
            method: "POST",
            credentials: "include",
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export const fetchChatInvite = async (groupId: number): Promise<string | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/invite`, {
            method: "POST",
            credentials: "include",
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data) || typeof json.data.token !== "string") return null;
        return json.data.token;
    } catch {
        return null;
    }
};

export const resetChatInvite = async (groupId: number): Promise<boolean> => {
    if (!CHAT_API_BASE) return false;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/invite`, {
            method: "DELETE",
            credentials: "include",
        });
        const json: unknown = await res.json();
        return res.ok && isRecord(json) && json.success === true;
    } catch {
        return false;
    }
};

export const joinChatInvite = async (token: string): Promise<{ status: "joined" | "pending"; group_id: number } | null> => {
    if (!CHAT_API_BASE || !token) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/invites/${encodeURIComponent(token)}/join`, {
            method: "POST",
            credentials: "include",
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        const data = json.data;
        if ((data.status !== "joined" && data.status !== "pending") || typeof data.group_id !== "number") return null;
        return { status: data.status, group_id: data.group_id };
    } catch {
        return null;
    }
};

export const fetchChatGroupRequests = async (groupId: number): Promise<ChatPendingRequest[] | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/requests`, { credentials: "include" });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !Array.isArray(json.data)) return null;
        return json.data as ChatPendingRequest[];
    } catch {
        return null;
    }
};

export const decideChatGroupRequest = async (
    groupId: number,
    suid: string,
    approve: boolean
): Promise<ChatGroupData | null> => {
    if (!CHAT_API_BASE || !suid) return null;
    try {
        const action = approve ? "approve" : "reject";
        const res = await fetch(`${CHAT_API_BASE}/chat/groups/${encodeURIComponent(groupId)}/requests/${encodeURIComponent(suid)}/${action}`, {
            method: "POST",
            credentials: "include",
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return json.data as unknown as ChatGroupData;
    } catch {
        return null;
    }
};

export const fetchDmChatSettings = async (peerSuid: string): Promise<DmChatSettings | null> => {
    if (!CHAT_API_BASE || !peerSuid) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/dm/${encodeURIComponent(peerSuid)}/settings`, { credentials: "include" });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        const data = json.data;
        return {
            ttl_ms: typeof data.ttl_ms === "number" ? data.ttl_ms : null,
            advanced_privacy: data.advanced_privacy === true,
        };
    } catch {
        return null;
    }
};

export const patchDmChatSettings = async (
    peerSuid: string,
    patch: Partial<DmChatSettings>
): Promise<DmChatSettings | null> => {
    if (!CHAT_API_BASE || !peerSuid) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/dm/${encodeURIComponent(peerSuid)}/settings`, {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
        });
        const json: unknown = await res.json();
        if (!res.ok || !isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        const data = json.data;
        return {
            ttl_ms: typeof data.ttl_ms === "number" ? data.ttl_ms : null,
            advanced_privacy: data.advanced_privacy === true,
        };
    } catch {
        return null;
    }
};

export const toMessage = (convKey: string, m: any): ChatMessage => ({
    id: String(m.id ?? m.message_id ?? `${m.created_at}-${m.sender_suid}`),
    client_id: m.client_id ? String(m.client_id) : undefined,
    conv_key: convKey,
    sender_suid: String(m.sender_suid ?? m.sender_id ?? m.suid),
    sender_name: String(m.sender_name ?? m.name ?? ""),
    text: String(m.text ?? m.body ?? m.message_text ?? m.message ?? ""),
    time: String(m.time ?? m.created_at ?? new Date().toISOString()),
    deleted: Boolean(m.deleted),
    file: toFileMeta(m.attachment),
    reactions: m.reactions && typeof m.reactions === "object" && !Array.isArray(m.reactions)
        ? (m.reactions as Record<string, string>)
        : undefined,
});

export type ReactionResult = { ok: true; reactions: Record<string, string> } | { ok: false; status: number };

export const setReactionRemote = async (p: {
    convKey: string;
    messageId?: string;
    clientId?: string;
    emoji: string | null;
}): Promise<ReactionResult> => {
    if (!CHAT_API_BASE) return { ok: false, status: 0 };
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/reactions`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                conv_key: p.convKey,
                ...(p.messageId !== undefined ? { message_id: p.messageId } : {}),
                ...(p.clientId !== undefined ? { client_id: p.clientId } : {}),
                emoji: p.emoji,
            }),
        });
        if (!res.ok) return { ok: false, status: res.status };
        const json: unknown = await res.json();
        if (
            typeof json === "object" &&
            json !== null &&
            "success" in json &&
            json.success === true &&
            "data" in json &&
            typeof json.data === "object" &&
            json.data !== null &&
            "reactions" in json.data &&
            typeof json.data.reactions === "object" &&
            json.data.reactions !== null &&
            !Array.isArray(json.data.reactions)
        ) {
            return { ok: true, reactions: json.data.reactions as Record<string, string> };
        }
        return { ok: false, status: res.status };
    } catch {
        return { ok: false, status: 0 };
    }
};

export const lookupUserBySuid = async (suid: string): Promise<{ suid: string; name: string; avatar: string | null; role_code?: string } | null> => {
    if (!CHAT_API_BASE || !suid) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/users/lookup/${encodeURIComponent(suid)}`, {
            credentials: "include",
        });
        if (!res.ok) return null;
        const json = await res.json();
        return json.success && json.data ? json.data : null;
    } catch {
        return null;
    }
};

export const fetchContacts = async (): Promise<any[] | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/contacts`, {
            credentials: "include",
        });
        if (!res.ok) return null;
        const json = await res.json();
        return json.success && Array.isArray(json.data) ? json.data : null;
    } catch {
        return null;
    }
};

export const saveContact = async (userId: string, nickname?: string): Promise<boolean> => {
    if (!CHAT_API_BASE || !userId) return false;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/contacts`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_id: userId, nickname }),
        });
        return res.ok;
    } catch {
        return false;
    }
};

export const fetchConversations = async (): Promise<any[] | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/conversations`, {
            credentials: "include",
        });
        if (!res.ok) return null;
        const json = await res.json();
        return json.success && Array.isArray(json.data) ? json.data : null;
    } catch {
        return null;
    }
};

export const sendDirectMessage = async (
    toUserId: string,
    body: string,
    clientId: string,
    attachment?: UploadedChatAttachment,
    signal?: AbortSignal
): Promise<DirectMessageResponse | null> => {
    if (!CHAT_API_BASE || !toUserId || (!body && !attachment)) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/messages`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                to_user_id: toUserId,
                ...(body ? { body } : {}),
                client_id: clientId,
                ...(attachment ? { attachment } : {}),
            }),
            signal,
        });
        if (!res.ok) return null;
        const json = await res.json();
        return json.success && json.data ? json.data : null;
    } catch {
        return null;
    }
};

export const fetchPeerMessagesWithMeta = async (
    peerId: string
): Promise<{ messages: ChatMessage[]; meta: PeerReadMeta | null } | null> => {
    if (!CHAT_API_BASE || !peerId) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/peer/${encodeURIComponent(peerId)}/messages`, {
            credentials: "include",
        });
        if (!res.ok) return null;
        const json = await res.json();
        const arr = Array.isArray(json) ? json : json?.data;
        if (!Array.isArray(arr)) return null;
        const meta =
            json?.meta && typeof json.meta === "object" && !Array.isArray(json.meta)
                ? (json.meta as PeerReadMeta)
                : null;
        return { messages: arr.map((m: any) => toMessage("", m)), meta };
    } catch {
        return null;
    }
};

export const fetchPeerMessages = async (peerId: string): Promise<ChatMessage[] | null> => {
    const result = await fetchPeerMessagesWithMeta(peerId);
    return result?.messages ?? null;
};

export const markPeerRead = async (peerId: string, upToMessageId: string): Promise<boolean> => {
    if (!CHAT_API_BASE || !peerId || !/^\d+$/.test(upToMessageId)) return false;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/peer/${encodeURIComponent(peerId)}/read`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ up_to_message_id: upToMessageId }),
        });
        if (!res.ok) return false;
        const json = await res.json();
        return json.success === true;
    } catch {
        return false;
    }
};

export const markGroupRead = async (groupId: number, upToMessageId: string): Promise<boolean> => {
    if (!CHAT_API_BASE || !Number.isFinite(groupId) || !/^\d+$/.test(upToMessageId)) return false;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/group_${encodeURIComponent(groupId)}/read`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ up_to_message_id: upToMessageId }),
        });
        if (!res.ok) return false;
        const json: unknown = await res.json();
        return isRecord(json) && json.success === true;
    } catch {
        return false;
    }
};

export const fetchRemoteMessages = async (
    convKey: string,
    before?: string,
    limit = 50
): Promise<ChatMessage[] | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const params = new URLSearchParams();
        if (before) params.set("before", before);
        params.set("limit", String(limit));
        const query = params.toString();
        const res = await fetch(`${CHAT_API_BASE}/chat/${encodeURIComponent(convKey)}/messages${query ? `?${query}` : ""}`, {
            credentials: "include",
        });
        if (!res.ok) return null;
        const json = await res.json();
        const arr = Array.isArray(json) ? json : json?.data;
        return Array.isArray(arr) ? arr.map((m: any) => toMessage(convKey, m)) : null;
    } catch {
        return null;
    }
};

export const postRemoteMessage = async (
    convKey: string,
    text: string,
    clientId: string,
    attachment?: UploadedChatAttachment,
    signal?: AbortSignal
): Promise<ChatMessage | null> => {
    if (!CHAT_API_BASE) return null;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/${encodeURIComponent(convKey)}/messages`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...(text ? { text } : {}),
                client_id: clientId,
                ...(attachment ? { attachment } : {}),
            }),
            signal,
        });
        if (!res.ok) return null;
        const json: unknown = await res.json();
        if (!isRecord(json) || json.success !== true || !isRecord(json.data)) return null;
        return toMessage(convKey, json.data);
    } catch {
        return null;
    }
};

export const setRemoteMessagePinned = async (messageId: string, pinned: boolean): Promise<boolean> => {
    if (!CHAT_API_BASE || !/^\d+$/.test(messageId)) return false;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/messages/${encodeURIComponent(messageId)}/pin`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pinned }),
        });
        if (!res.ok) return false;
        const json: unknown = await res.json();
        return isRecord(json) && json.success === true;
    } catch {
        return false;
    }
};

export const deleteRemoteMessage = async (messageId: string): Promise<boolean> => {
    if (!CHAT_API_BASE || !messageId) return false;
    try {
        const res = await fetch(`${CHAT_API_BASE}/chat/messages/${encodeURIComponent(messageId)}`, {
            method: "DELETE",
            credentials: "include",
        });
        if (!res.ok) return false;
        const json: unknown = await res.json();
        return isRecord(json) && json.success === true;
    } catch {
        return false;
    }
};
