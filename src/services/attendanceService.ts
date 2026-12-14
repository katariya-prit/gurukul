import type { AuthUser } from "../Types/Role-create";
import type { FunctionalityPreviewState } from "../context/FunctionalityPreviewContext";
import { mockAssignments, mockRoleFunctionalityPermissions } from "../pages/FunctionalityManager/services/mockData";
import type {
    DepartmentFunctionality,
    FunctionalityPermissionActions,
    RoleFunctionalityPermissionsMap,
} from "../pages/FunctionalityManager/types";

export type AttendanceStatus = "present" | "absent" | "late";

export interface AttendanceMember {
    suid: number;
    name: string;
    roleCode: "HEAD100" | "SECHEAD101" | "STUDENT";
    roleLabel: string;
    departmentId: number;
    departmentName: string;
    sectionId: number | null;
    sectionName: string | null;
}

export interface AttendanceRecord {
    id: string;
    date: string;
    memberSuid: number;
    memberName: string;
    memberRoleCode: "HEAD100" | "SECHEAD101" | "STUDENT";
    memberRoleLabel: string;
    departmentId: number;
    sectionId: number | null;
    sectionName: string | null;
    status: AttendanceStatus;
    markedBy: string;
    note?: string;
}

export interface AttendanceAccessInfo {
    isActive: boolean;
    isPreview: boolean;
    effectiveRoleCode: string;
    canViewMyAttendance: boolean;
    canManageAttendance: boolean;
    allowedTargetRoles: Array<"SECHEAD101" | "STUDENT">;
}

const ATTENDANCE_STORAGE_KEY = "fm_attendance_records_v1";
const ROLE_FUNC_PERMS_STORAGE_KEY = "fm_role_functionality_permissions_v2";
const DEPT_FUNCS_STORAGE_KEY = "fm_department_functionalities_v1";
const ATTENDANCE_UPDATED_EVENT = "fm-attendance-updated";

export function notifyAttendanceUpdated(): void {
    window.dispatchEvent(new Event(ATTENDANCE_UPDATED_EVENT));
}

export function subscribeAttendanceUpdates(listener: () => void): () => void {
    window.addEventListener(ATTENDANCE_UPDATED_EVENT, listener);
    return () => window.removeEventListener(ATTENDANCE_UPDATED_EVENT, listener);
}

export const MOCK_ATTENDANCE_MEMBERS: AttendanceMember[] = [
    {
        suid: 200101,
        name: "Raghavendra Joshi",
        roleCode: "HEAD100",
        roleLabel: "Department Head",
        departmentId: 1,
        departmentName: "Music",
        sectionId: null,
        sectionName: null,
    },
    {
        suid: 200201,
        name: "Kavan Desai",
        roleCode: "SECHEAD101",
        roleLabel: "Section Head",
        departmentId: 1,
        departmentName: "Music",
        sectionId: 1,
        sectionName: "Sargam",
    },
    {
        suid: 200202,
        name: "Nidhi Trivedi",
        roleCode: "SECHEAD101",
        roleLabel: "Section Head",
        departmentId: 1,
        departmentName: "Music",
        sectionId: 2,
        sectionName: "Ridham",
    },
    {
        suid: 100001,
        name: "Aarav Patel",
        roleCode: "STUDENT",
        roleLabel: "Student",
        departmentId: 1,
        departmentName: "Music",
        sectionId: 1,
        sectionName: "Sargam",
    },
    {
        suid: 100002,
        name: "Diya Shah",
        roleCode: "STUDENT",
        roleLabel: "Student",
        departmentId: 1,
        departmentName: "Music",
        sectionId: 1,
        sectionName: "Sargam",
    },
    {
        suid: 100003,
        name: "Kabir Mehta",
        roleCode: "STUDENT",
        roleLabel: "Student",
        departmentId: 1,
        departmentName: "Music",
        sectionId: 2,
        sectionName: "Ridham",
    },
    {
        suid: 100004,
        name: "Meera Parmar",
        roleCode: "STUDENT",
        roleLabel: "Student",
        departmentId: 1,
        departmentName: "Music",
        sectionId: 2,
        sectionName: "Ridham",
    },
    {
        suid: 100005,
        name: "Ishaan Dave",
        roleCode: "STUDENT",
        roleLabel: "Student",
        departmentId: 1,
        departmentName: "Music",
        sectionId: 1,
        sectionName: "Sargam",
    },
];

function formatDateIso(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function buildSeedRecords(): AttendanceRecord[] {
    const records: AttendanceRecord[] = [];
    const today = new Date();
    for (let offset = 13; offset >= 0; offset -= 1) {
        const current = new Date(today);
        current.setDate(today.getDate() - offset);
        if (current.getDay() === 0) continue;
        const iso = formatDateIso(current);
        MOCK_ATTENDANCE_MEMBERS.forEach((member, idx) => {
            const hash = (offset * 7 + idx * 3) % 14;
            let status: AttendanceStatus = "present";
            if (hash === 1) status = "absent";
            else if (hash === 4) status = "late";
            records.push({
                id: `${iso}_${member.suid}`,
                date: iso,
                memberSuid: member.suid,
                memberName: member.name,
                memberRoleCode: member.roleCode,
                memberRoleLabel: member.roleLabel,
                departmentId: member.departmentId,
                sectionId: member.sectionId,
                sectionName: member.sectionName,
                status,
                markedBy: member.roleCode === "SECHEAD101" ? "Department Head" : "Section Head",
            });
        });
    }
    return records;
}

export function getAttendanceRecords(): AttendanceRecord[] {
    try {
        const raw = localStorage.getItem(ATTENDANCE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as AttendanceRecord[];
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        }
    } catch {
        const seeded = buildSeedRecords();
        return seeded;
    }
    const seeded = buildSeedRecords();
    try {
        localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(seeded));
    } catch {
        return seeded;
    }
    return seeded;
}

export function saveAttendanceBatch(
    date: string,
    updates: Array<{ member: AttendanceMember; status: AttendanceStatus; note?: string }>,
    markedBy: string
): AttendanceRecord[] {
    const existing = getAttendanceRecords();
    const updateMap = new Map<string, AttendanceRecord>();
    for (const row of existing) {
        updateMap.set(`${row.date}_${row.memberSuid}`, row);
    }
    for (const item of updates) {
        const key = `${date}_${item.member.suid}`;
        updateMap.set(key, {
            id: key,
            date,
            memberSuid: item.member.suid,
            memberName: item.member.name,
            memberRoleCode: item.member.roleCode,
            memberRoleLabel: item.member.roleLabel,
            departmentId: item.member.departmentId,
            sectionId: item.member.sectionId,
            sectionName: item.member.sectionName,
            status: item.status,
            markedBy,
            note: item.note,
        });
    }
    const next = Array.from(updateMap.values()).sort((a, b) => b.date.localeCompare(a.date));
    try {
        localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(next));
        notifyAttendanceUpdated();
    } catch {
        return next;
    }
    return next;
}

function readRoleFunctionalityPermissions(): RoleFunctionalityPermissionsMap {
    try {
        const raw = localStorage.getItem(ROLE_FUNC_PERMS_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as RoleFunctionalityPermissionsMap;
            if (parsed && typeof parsed === "object") {
                return parsed;
            }
        }
    } catch {
        return mockRoleFunctionalityPermissions;
    }
    return mockRoleFunctionalityPermissions;
}

function isFunctionalityEnabledForDepartment(
    departmentId: number | null | undefined,
    functionalityId: number
): boolean {
    if (!departmentId) return false;
    try {
        const raw = localStorage.getItem(DEPT_FUNCS_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as DepartmentFunctionality[];
            if (Array.isArray(parsed)) {
                return parsed.some(
                    (entry) =>
                        Number(entry.departmentId) === Number(departmentId) &&
                        Number(entry.functionalityId) === Number(functionalityId) &&
                        Boolean(entry.isEnabled)
                );
            }
        }
    } catch {
        return mockAssignments.some(
            (entry) =>
                Number(entry.departmentId) === Number(departmentId) &&
                Number(entry.functionalityId) === Number(functionalityId) &&
                Boolean(entry.isEnabled)
        );
    }
    return mockAssignments.some(
        (entry) =>
            Number(entry.departmentId) === Number(departmentId) &&
            Number(entry.functionalityId) === Number(functionalityId) &&
            Boolean(entry.isEnabled)
    );
}

function getTargetRolesForManager(roleCode: string): Array<"SECHEAD101" | "STUDENT"> {
    if (roleCode === "HEAD100") return ["SECHEAD101", "STUDENT"];
    if (roleCode === "SECHEAD101") return ["STUDENT"];
    if (roleCode === "SUPER_ADMIN") return [];
    return ["STUDENT"];
}

export function getAttendanceAccess(
    user: AuthUser | null,
    preview: FunctionalityPreviewState | null
): AttendanceAccessInfo {
    const isSuperAdmin = user?.roleCode === "SUPER_ADMIN";
    const isAttendancePreview = Boolean(isSuperAdmin && preview?.key === "attendance");

    if (isSuperAdmin && !isAttendancePreview) {
        return {
            isActive: false,
            isPreview: false,
            effectiveRoleCode: "SUPER_ADMIN",
            canViewMyAttendance: false,
            canManageAttendance: false,
            allowedTargetRoles: [],
        };
    }

    const effectiveRoleCode = isAttendancePreview && preview
        ? preview.previewRoleCode
        : user?.roleCode ?? "USER";

    if (effectiveRoleCode === "SUPER_ADMIN") {
        return {
            isActive: false,
            isPreview: isAttendancePreview,
            effectiveRoleCode,
            canViewMyAttendance: false,
            canManageAttendance: false,
            allowedTargetRoles: [],
        };
    }

    const permsMap = readRoleFunctionalityPermissions();
    const attendanceId = preview?.key === "attendance" ? preview.functionalityId : 1;

    if (!isAttendancePreview) {
        const enabledForDept = isFunctionalityEnabledForDepartment(user?.departmentId, attendanceId);
        if (!enabledForDept) {
            return {
                isActive: false,
                isPreview: false,
                effectiveRoleCode,
                canViewMyAttendance: false,
                canManageAttendance: false,
                allowedTargetRoles: [],
            };
        }
    }

    const defaultHeadPerms: FunctionalityPermissionActions = {
        view: true,
        create: true,
        edit: true,
        delete: false,
    };
    const rolePerms: FunctionalityPermissionActions | undefined =
        permsMap[effectiveRoleCode]?.[attendanceId] ??
        mockRoleFunctionalityPermissions[effectiveRoleCode]?.[attendanceId] ??
        (effectiveRoleCode === "HEAD100" ? defaultHeadPerms : undefined);

    const hasAnyPerm = Boolean(
        rolePerms?.view || rolePerms?.create || rolePerms?.edit || rolePerms?.delete
    );
    const hasManagePerm = Boolean(rolePerms?.create || rolePerms?.edit);

    if (!isAttendancePreview && !hasAnyPerm) {
        return {
            isActive: false,
            isPreview: false,
            effectiveRoleCode,
            canViewMyAttendance: false,
            canManageAttendance: false,
            allowedTargetRoles: [],
        };
    }

    return {
        isActive: true,
        isPreview: isAttendancePreview,
        effectiveRoleCode,
        canViewMyAttendance: isAttendancePreview || hasAnyPerm,
        canManageAttendance: hasManagePerm,
        allowedTargetRoles: hasManagePerm ? getTargetRolesForManager(effectiveRoleCode) : [],
    };
}

export function getSelfMemberForRole(
    roleCode: string,
    user: AuthUser | null
): AttendanceMember {
    if (roleCode === "HEAD100") {
        return MOCK_ATTENDANCE_MEMBERS.find((m) => m.roleCode === "HEAD100") ?? MOCK_ATTENDANCE_MEMBERS[0];
    }
    if (roleCode === "SECHEAD101") {
        return MOCK_ATTENDANCE_MEMBERS.find((m) => m.roleCode === "SECHEAD101") ?? MOCK_ATTENDANCE_MEMBERS[1];
    }
    const matchedBySuid = user?.suid
        ? MOCK_ATTENDANCE_MEMBERS.find((m) => m.suid === Number(user.suid))
        : undefined;
    return matchedBySuid ?? MOCK_ATTENDANCE_MEMBERS.find((m) => m.roleCode === "STUDENT") ?? MOCK_ATTENDANCE_MEMBERS[3];
}

export function getManageableMembers(
    access: AttendanceAccessInfo,
    user: AuthUser | null
): AttendanceMember[] {
    if (!access.canManageAttendance || access.allowedTargetRoles.length === 0) {
        return [];
    }
    return MOCK_ATTENDANCE_MEMBERS.filter((member) => {
        if (!access.allowedTargetRoles.includes(member.roleCode as "SECHEAD101" | "STUDENT")) {
            return false;
        }
        if (access.effectiveRoleCode === "SECHEAD101" && !access.isPreview && user?.sectionId) {
            return member.sectionId === Number(user.sectionId);
        }
        if (access.effectiveRoleCode === "SECHEAD101" && access.isPreview) {
            return member.sectionId === 1;
        }
        return true;
    });
}
