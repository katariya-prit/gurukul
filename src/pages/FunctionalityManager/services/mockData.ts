import type {
    DashboardWidget,
    DepartmentFunctionality,
    DepartmentOption,
    EnrollmentStudent,
    Functionality,
    FunctionalityItem,
    ItemLevel,
    ItemPermissions,
    ItemRubric,
    PermissionOption,
    RoleFunctionalityPermissionsMap,
    RoleSummary,
    RubricCriterion,
} from "../types";

export const mockDepartments: DepartmentOption[] = [
    { id: 1, name: "Music" },
    { id: 2, name: "Dancing" },
    { id: 3, name: "Computer and Technology" },
    { id: 4, name: "Accounting" },
];

export const mockRoles: RoleSummary[] = [
    { roleCode: "SUPER_ADMIN", roleName: "Super Admin", description: "Full access across all departments and functionalities." },
    { roleCode: "HEAD100", roleName: "Department Head", description: "Manages assigned department works and functionalities." },
    { roleCode: "SECHEAD101", roleName: "Section Head", description: "Manages section students and lessons." },
    { roleCode: "STUDENT", roleName: "Student", description: "Accesses enrolled learning items and submissions." },
    { roleCode: "USER", roleName: "User", description: "Standard portal user access." },
];

export const mockRoleFunctionalityPermissions: RoleFunctionalityPermissionsMap = {
    SUPER_ADMIN: {
        1: { view: true, create: true, edit: true, delete: true },
        2: { view: true, create: true, edit: true, delete: true },
        3: { view: true, create: true, edit: true, delete: true },
    },
    HEAD100: {
        1: { view: true, create: true, edit: true, delete: false },
        2: { view: true, create: true, edit: true, delete: false },
    },
    SECHEAD101: {
        1: { view: true, create: true, edit: false, delete: false },
    },
    STUDENT: {
        1: { view: true, create: false, edit: false, delete: false },
    },
};

const functionalitySeeds = [
    { name: "Attendance", key: "attendance", icon: "calendar-check", evaluatorType: "teacher" as const, scope: "basic" as const, departmentId: null, departmentName: null },
    { name: "Stage Sound Setup", key: "stage_sound_setup", icon: "music", evaluatorType: "teacher" as const, scope: "extra" as const, departmentId: 1, departmentName: "Music" },
    { name: "Costume Inventory", key: "costume_inventory", icon: "sparkles", evaluatorType: "teacher" as const, scope: "extra" as const, departmentId: 2, departmentName: "Dancing" },
];

const itemLabels = ["Session", "Session", "Session", "Session"];
const itemNames = [
    ["Morning Session", "Evening Session"],
    ["Morning Practice", "Evening Practice"],
    ["Lab Session", "Theory Session"],
    ["Daily Session", "Workshop"],
];
const rubricCriteria: RubricCriterion[] = [
    { key: "accuracy", label: "Accuracy", weight: 35, maxPoints: 35 },
    { key: "technique", label: "Technique", weight: 35, maxPoints: 35 },
    { key: "expression", label: "Expression", weight: 30, maxPoints: 30 },
];
const levelSeeds = [
    { levelNo: 1, name: "Beginner", minPoints: 0, promoteMode: "auto" as const },
    { levelNo: 2, name: "Intermediate", minPoints: 100, promoteMode: "auto" as const },
    { levelNo: 3, name: "Advanced", minPoints: 300, promoteMode: "auto" as const },
    { levelNo: 4, name: "Expert", minPoints: 600, promoteMode: "auto" as const },
];

let nextFunctionalityId = functionalitySeeds.length + 1;
let nextItemId = 1;
let nextRubricId = 1;
let nextLevelId = 1;
let nextWidgetId = 4;

export const mockFunctionalities: Functionality[] = functionalitySeeds.map((seed, index) => ({
    id: index + 1,
    key: seed.key,
    name: seed.name,
    description: seed.scope === "extra"
        ? `Personal department workflow for ${seed.departmentName ?? "selected department"}.`
        : `Track daily ${seed.name.toLowerCase()} across all departments.`,
    icon: seed.icon,
    themeColor: ["#6366f1", "#10b981", "#8b5cf6"][index],
    evaluatorType: seed.evaluatorType,
    scope: seed.scope,
    departmentId: seed.departmentId,
    departmentName: seed.departmentName,
    isActive: true,
    departmentCount: seed.scope === "extra" ? 1 : mockDepartments.length,
    itemCount: 0,
}));

export const mockAssignments: DepartmentFunctionality[] = [];
export const mockItems: FunctionalityItem[] = [];
export const mockRubrics: ItemRubric[] = [];
export const mockLevels: ItemLevel[] = [];
export const mockWidgets: DashboardWidget[] = [
    {
        id: 1,
        functionalityId: 1,
        functionalityName: "Attendance",
        itemId: null,
        itemName: null,
        widgetType: "levelBadge",
        title: "Attendance Summary",
        config: { showPoints: true },
        roles: ["STUDENT"],
        sortOrder: 1,
        isActive: true,
    },
    {
        id: 2,
        functionalityId: 1,
        functionalityName: "Attendance",
        itemId: 1,
        itemName: "Morning Session",
        widgetType: "recentMarks",
        title: "Recent Attendance",
        config: { limit: 5 },
        roles: ["STUDENT", "HEAD100"],
        sortOrder: 2,
        isActive: true,
    },
];

export const mockPermissionOptions: {
    roles: PermissionOption[];
    sections: PermissionOption[];
    users: PermissionOption[];
} = {
    roles: [
        { id: "HEAD100", label: "Department Head" },
        { id: "SECHEAD101", label: "Section Head" },
        { id: "STUDENT", label: "Student" },
        { id: "USER", label: "User" },
    ],
    sections: [
        { id: 1, label: "Sargam" },
        { id: 2, label: "Ridham" },
        { id: 3, label: "Nritya" },
    ],
    users: [
        { id: 100001, label: "Aarav Patel" },
        { id: 100002, label: "Diya Shah" },
        { id: 100003, label: "Kabir Mehta" },
        { id: 100004, label: "Meera Joshi" },
    ],
};

export const mockItemPermissions = new Map<number, ItemPermissions>();

export const mockStudents: EnrollmentStudent[] = [
    { suid: 100001, name: "Aarav Patel", departmentId: 1, sectionId: 1, sectionName: "Sargam", enrolled: false },
    { suid: 100002, name: "Diya Shah", departmentId: 1, sectionId: 2, sectionName: "Ridham", enrolled: false },
    { suid: 100003, name: "Kabir Mehta", departmentId: 2, sectionId: 3, sectionName: "Nritya", enrolled: false },
    { suid: 100004, name: "Meera Joshi", departmentId: 3, sectionId: null, sectionName: null, enrolled: false },
    { suid: 100005, name: "Ishaan Dave", departmentId: 4, sectionId: null, sectionName: null, enrolled: false },
];

export const mockEnrollmentByItem = new Map<number, Set<number>>();

for (let functionalityIndex = 0; functionalityIndex < functionalitySeeds.length; functionalityIndex += 1) {
    const functionality = mockFunctionalities[functionalityIndex];
    if (functionality.scope === "extra" && functionality.departmentId) {
        mockAssignments.push({
            id: mockAssignments.length + 1,
            departmentId: functionality.departmentId,
            departmentName: functionality.departmentName ?? "Department",
            functionalityId: functionality.id,
            itemLabel: "Task",
            isEnabled: true,
        });
        continue;
    }
    for (let departmentIndex = 0; departmentIndex < 1; departmentIndex += 1) {
        const department = mockDepartments[departmentIndex];
        const assignment: DepartmentFunctionality = {
            id: mockAssignments.length + 1,
            departmentId: department.id,
            departmentName: department.name,
            functionalityId: functionality.id,
            itemLabel: itemLabels[departmentIndex],
            isEnabled: true,
        };
        mockAssignments.push(assignment);

        for (const name of itemNames[departmentIndex]) {
            const itemId = nextItemId;
            nextItemId += 1;
            mockItems.push({
                id: itemId,
                functionalityId: functionality.id,
                functionalityName: functionality.name,
                departmentId: department.id,
                departmentName: department.name,
                itemLabel: assignment.itemLabel,
                name,
                icon: "calendar-check",
                isActive: true,
                currentRubricVersion: itemId === 1 ? 2 : 1,
                levelCount: levelSeeds.length,
            });

            if (itemId === 1) {
                mockRubrics.push({
                    id: nextRubricId,
                    itemId,
                    version: 1,
                    criteria: rubricCriteria.map((criterion) => ({ ...criterion })),
                    maxPoints: 100,
                    isCurrent: false,
                    createdAt: "2025-01-15T12:00:00.000Z",
                    createdBy: "Super Admin",
                });
                nextRubricId += 1;
                mockRubrics.push({
                    id: nextRubricId,
                    itemId,
                    version: 2,
                    criteria: rubricCriteria.map((criterion) => ({ ...criterion })),
                    maxPoints: 100,
                    isCurrent: true,
                    createdAt: "2025-03-10T12:00:00.000Z",
                    createdBy: "Super Admin",
                });
                nextRubricId += 1;
            } else {
                mockRubrics.push({
                    id: nextRubricId,
                    itemId,
                    version: 1,
                    criteria: rubricCriteria.map((criterion) => ({ ...criterion })),
                    maxPoints: 100,
                    isCurrent: true,
                    createdAt: "2025-03-10T12:00:00.000Z",
                    createdBy: "Super Admin",
                });
                nextRubricId += 1;
            }

            for (const level of levelSeeds) {
                mockLevels.push({ id: nextLevelId, itemId, ...level });
                nextLevelId += 1;
            }

            if (itemId === 1) {
                mockItemPermissions.set(itemId, {
                    roleCodes: ["HEAD100", "SECHEAD101"],
                    sectionIds: [1, 2],
                    userSuids: [100001],
                });
                mockEnrollmentByItem.set(itemId, new Set([100001]));
            } else if (itemId === 4) {
                mockItemPermissions.set(itemId, {
                    roleCodes: ["HEAD100"],
                    sectionIds: [3],
                    userSuids: [100003],
                });
            }
        }
    }
}

export function updateMockFunctionalityCounts(): void {
    for (const functionality of mockFunctionalities) {
        functionality.departmentCount = mockAssignments.filter(
            (assignment) => assignment.functionalityId === functionality.id && assignment.isEnabled
        ).length;
        functionality.itemCount = mockItems.filter((item) => item.functionalityId === functionality.id).length;
    }
}

updateMockFunctionalityCounts();

export function createMockFunctionalityId(): number {
    const id = nextFunctionalityId;
    nextFunctionalityId += 1;
    return id;
}

export function createMockItemId(): number {
    const id = nextItemId;
    nextItemId += 1;
    return id;
}

export function createMockRubricId(): number {
    const id = nextRubricId;
    nextRubricId += 1;
    return id;
}

export function createMockLevelId(): number {
    const id = nextLevelId;
    nextLevelId += 1;
    return id;
}

export function createMockWidgetId(): number {
    const id = nextWidgetId;
    nextWidgetId += 1;
    return id;
}
