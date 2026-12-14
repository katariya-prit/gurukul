import { useCallback, useEffect, useMemo, useState } from "react";
import { LuCheckCheck, LuSave, LuSearch, LuShieldCheck, LuX } from "react-icons/lu";
import { toast } from "sonner";
import Button from "../../../components/common/Button";
import Checkbox from "../../../components/common/Checkbox";
import SearchableDropdown from "../../../components/common/SearchableDropdown";
import { useTheme } from "../../../components/theme/ThemeContext";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import PageHeader from "../components/PageHeader";
import SkeletonList from "../components/SkeletonList";
import { functionalityManagerService } from "../services/functionalityManagerService";
import { notifyAttendanceUpdated } from "../../../services/attendanceService";
import type {
    Functionality,
    FunctionalityPermissionActions,
    FunctionalityScope,
    RoleFunctionalityPermissionsMap,
    RoleSummary,
} from "../types";
import { ICON_OPTIONS } from "../utils/constants";

const ACTIONS: Array<{ key: keyof FunctionalityPermissionActions; label: string }> = [
    { key: "view", label: "View" },
    { key: "create", label: "Create" },
    { key: "edit", label: "Edit" },
    { key: "delete", label: "Delete" },
];

const EMPTY_ACTIONS: FunctionalityPermissionActions = {
    view: false,
    create: false,
    edit: false,
    delete: false,
};

export default function FunctionalityRolePermissionsPage() {
    const { theme } = useTheme();
    const [roles, setRoles] = useState<RoleSummary[]>([]);
    const [functionalities, setFunctionalities] = useState<Functionality[]>([]);
    const [permissionsMap, setPermissionsMap] = useState<RoleFunctionalityPermissionsMap>({});
    const [savedSnapshot, setSavedSnapshot] = useState<string>("{}");
    const [selectedRoleCode, setSelectedRoleCode] = useState<string>("");
    const [roleSearch, setRoleSearch] = useState("");
    const [funcSearch, setFuncSearch] = useState("");
    const [scopeFilter, setScopeFilter] = useState<"all" | FunctionalityScope>("all");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [loadedRoles, loadedFuncs, loadedPerms] = await Promise.all([
                functionalityManagerService.getRoles(),
                functionalityManagerService.getFunctionalities(),
                functionalityManagerService.getRoleFunctionalityPermissions(),
            ]);
            setRoles(loadedRoles);
            setFunctionalities(loadedFuncs);
            setPermissionsMap(loadedPerms);
            setSavedSnapshot(JSON.stringify(loadedPerms));
            setSelectedRoleCode((current) => {
                if (current && loadedRoles.some((r) => r.roleCode === current)) return current;
                return loadedRoles[0]?.roleCode ?? "";
            });
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "Could not load roles and functionality permissions.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadAll();
    }, [loadAll]);

    const selectedRole = useMemo(
        () => roles.find((role) => role.roleCode === selectedRoleCode) ?? null,
        [roles, selectedRoleCode]
    );

    const filteredRoles = useMemo(() => {
        const q = roleSearch.trim().toLowerCase();
        if (!q) return roles;
        return roles.filter(
            (role) =>
                role.roleName.toLowerCase().includes(q) ||
                role.roleCode.toLowerCase().includes(q)
        );
    }, [roleSearch, roles]);

    const filteredFunctionalities = useMemo(() => {
        const q = funcSearch.trim().toLowerCase();
        return functionalities.filter((entry) => {
            if (scopeFilter !== "all" && (entry.scope ?? "basic") !== scopeFilter) return false;
            if (!q) return true;
            return `${entry.name} ${entry.key} ${entry.departmentName ?? ""}`.toLowerCase().includes(q);
        });
    }, [funcSearch, functionalities, scopeFilter]);

    const getActionsFor = (roleCode: string, functionalityId: number): FunctionalityPermissionActions =>
        permissionsMap[roleCode]?.[functionalityId] ?? EMPTY_ACTIONS;

    const countAllowedFunctionalities = (roleCode: string) =>
        functionalities.filter((func) => {
            const actions = getActionsFor(roleCode, func.id);
            return actions.view || actions.create || actions.edit || actions.delete;
        }).length;

    const toggleAction = (functionalityId: number, action: keyof FunctionalityPermissionActions) => {
        if (!selectedRoleCode) return;
        setPermissionsMap((prev) => {
            const rolePerms = prev[selectedRoleCode] ?? {};
            const current = rolePerms[functionalityId] ?? EMPTY_ACTIONS;
            return {
                ...prev,
                [selectedRoleCode]: {
                    ...rolePerms,
                    [functionalityId]: {
                        ...current,
                        [action]: !current[action],
                    },
                },
            };
        });
    };

    const toggleRowAll = (functionalityId: number, value: boolean) => {
        if (!selectedRoleCode) return;
        setPermissionsMap((prev) => ({
            ...prev,
            [selectedRoleCode]: {
                ...(prev[selectedRoleCode] ?? {}),
                [functionalityId]: {
                    view: value,
                    create: value,
                    edit: value,
                    delete: value,
                },
            },
        }));
    };

    const setAllFiltered = (value: boolean) => {
        if (!selectedRoleCode) return;
        setPermissionsMap((prev) => {
            const updatedRolePerms = { ...(prev[selectedRoleCode] ?? {}) };
            for (const func of filteredFunctionalities) {
                updatedRolePerms[func.id] = {
                    view: value,
                    create: value,
                    edit: value,
                    delete: value,
                };
            }
            return {
                ...prev,
                [selectedRoleCode]: updatedRolePerms,
            };
        });
    };

    const hasUnsavedChanges = JSON.stringify(permissionsMap) !== savedSnapshot;

    const handleSave = async () => {
        if (!selectedRoleCode) return;
        setSaving(true);
        try {
            const updated = await functionalityManagerService.saveRoleFunctionalityPermissions(
                selectedRoleCode,
                permissionsMap[selectedRoleCode] ?? {}
            );
            setPermissionsMap(updated);
            setSavedSnapshot(JSON.stringify(updated));
            notifyAttendanceUpdated();
            toast.success(`Permissions saved for ${selectedRole?.roleName ?? selectedRoleCode}.`);
        } catch (saveError) {
            toast.error(saveError instanceof Error ? saveError.message : "Could not save permissions.");
        } finally {
            setSaving(false);
        }
    };

    const roleDropdownOptions = roles.map((role) => ({
        value: role.roleCode,
        label: `${role.roleName} (${role.roleCode})`,
    }));

    const surfaceClass = theme
        ? "border-slate-800 bg-slate-900/70 text-white"
        : "border-slate-200 bg-white text-slate-900";

    const mutedText = theme ? "text-slate-400" : "text-slate-500";

    return (
        <div className="w-full min-w-0">
            <PageHeader
                title="Functionality Permissions"
                description="Control which roles can View, Create, Edit, or Delete each Basic and Extra functionality."
                actions={
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                        {hasUnsavedChanges && (
                            <span
                                role="status"
                                className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-semibold ${
                                    theme ? "bg-amber-500/15 text-amber-300" : "bg-amber-50 text-amber-700"
                                }`}
                            >
                                Unsaved changes
                            </span>
                        )}
                        <Button
                            leftIcon={<LuSave />}
                            isLoading={saving}
                            loadingText="Saving..."
                            disabled={!selectedRoleCode}
                            onClick={() => void handleSave()}
                            className="min-h-[44px] w-full sm:w-auto"
                        >
                            Save Permissions
                        </Button>
                    </div>
                }
            />

            {loading ? (
                <SkeletonList rows={4} />
            ) : error ? (
                <ErrorState message={error} onRetry={() => void loadAll()} />
            ) : roles.length === 0 ? (
                <EmptyState
                    title="No roles found"
                    description="Create roles in Roles & Permissions to configure functionality access."
                />
            ) : (
                <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
                    <aside className={`rounded-2xl border p-4 ${surfaceClass}`}>
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <h2 className="text-sm font-bold uppercase tracking-wider">Roles ({roles.length})</h2>
                            <LuShieldCheck className={theme ? "text-blue-400" : "text-[#9b001c]"} />
                        </div>

                        <div className="lg:hidden">
                            <SearchableDropdown
                                label="Select Role"
                                placeholder="Choose a role"
                                searchPlaceholder="Search roles..."
                                options={roleDropdownOptions}
                                selectedValue={selectedRoleCode}
                                onSelect={(val) => setSelectedRoleCode(String(val))}
                            />
                        </div>

                        <div className="hidden lg:block space-y-3">
                            <div className="relative flex h-10 w-full items-center">
                                <LuSearch
                                    className={`pointer-events-none absolute left-3 text-sm ${mutedText}`}
                                    aria-hidden="true"
                                />
                                <input
                                    type="text"
                                    value={roleSearch}
                                    onChange={(event) => setRoleSearch(event.target.value)}
                                    placeholder="Search roles..."
                                    aria-label="Search roles"
                                    className={`h-10 w-full rounded-xl border pl-9 pr-8 text-sm outline-none transition ${
                                        theme
                                            ? "border-slate-700 bg-slate-800 text-white focus:border-blue-500"
                                            : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#9b001c]"
                                    }`}
                                />
                                {roleSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setRoleSearch("")}
                                        aria-label="Clear role search"
                                        className={`absolute right-2.5 ${mutedText}`}
                                    >
                                        <LuX className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>

                            <div className="max-h-[520px] space-y-1.5 overflow-y-auto pr-1">
                                {filteredRoles.map((role) => {
                                    const active = role.roleCode === selectedRoleCode;
                                    const allowedCount = countAllowedFunctionalities(role.roleCode);
                                    return (
                                        <button
                                            key={role.roleCode}
                                            type="button"
                                            onClick={() => setSelectedRoleCode(role.roleCode)}
                                            className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                                                active
                                                    ? theme
                                                        ? "border-blue-500 bg-blue-600/20 text-white"
                                                        : "border-[#9b001c] bg-red-50 text-[#9b001c]"
                                                    : theme
                                                        ? "border-slate-800 bg-slate-900/40 text-slate-200 hover:bg-slate-800"
                                                        : "border-slate-100 bg-slate-50/70 text-slate-700 hover:bg-slate-100"
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="truncate text-sm font-bold">{role.roleName}</span>
                                                <span
                                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                        active
                                                            ? theme
                                                                ? "bg-blue-500/30 text-blue-200"
                                                                : "bg-[#9b001c] text-white"
                                                            : theme
                                                                ? "bg-slate-800 text-slate-400"
                                                                : "bg-slate-200/80 text-slate-600"
                                                    }`}
                                                >
                                                    {allowedCount}/{functionalities.length}
                                                </span>
                                            </div>
                                            <p className={`mt-0.5 truncate font-mono text-[11px] ${mutedText}`}>
                                                {role.roleCode}
                                            </p>
                                        </button>
                                    );
                                })}
                                {filteredRoles.length === 0 && (
                                    <p className={`py-4 text-center text-xs ${mutedText}`}>No matching roles.</p>
                                )}
                            </div>
                        </div>
                    </aside>

                    <section className={`min-w-0 rounded-2xl border p-4 sm:p-5 ${surfaceClass}`}>
                        {selectedRole && (
                            <div className={`mb-5 flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between ${theme ? "border-slate-800" : "border-slate-100"}`}>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg font-bold truncate">{selectedRole.roleName}</h2>
                                        <span className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${theme ? "bg-slate-800 text-blue-300" : "bg-red-50 text-[#9b001c]"}`}>
                                            {selectedRole.roleCode}
                                        </span>
                                    </div>
                                    <p className={`mt-1 text-xs ${mutedText}`}>
                                        {selectedRole.description || "Select functionality permissions for this role."}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setAllFiltered(true)}
                                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                            theme
                                                ? "border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20"
                                                : "border-red-200 bg-red-50 text-[#9b001c] hover:bg-red-100"
                                        }`}
                                    >
                                        <LuCheckCheck />
                                        Grant All
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAllFiltered(false)}
                                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                            theme
                                                ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                                                : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                                        }`}
                                    >
                                        <LuX />
                                        Revoke All
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="relative flex h-11 w-full sm:max-w-xs items-center">
                                <LuSearch className={`pointer-events-none absolute left-3.5 text-base ${mutedText}`} aria-hidden="true" />
                                <input
                                    type="text"
                                    value={funcSearch}
                                    onChange={(event) => setFuncSearch(event.target.value)}
                                    placeholder="Search functionalities..."
                                    aria-label="Search functionalities"
                                    className={`h-11 w-full rounded-xl border pl-10 pr-9 text-base outline-none transition sm:text-sm ${
                                        theme
                                            ? "border-slate-700 bg-slate-800 text-white focus:border-blue-500"
                                            : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#9b001c]"
                                    }`}
                                />
                                {funcSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setFuncSearch("")}
                                        aria-label="Clear search"
                                        className={`absolute right-3 ${mutedText}`}
                                    >
                                        <LuX className="h-4 w-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {(["all", "basic", "extra"] as const).map((tab) => {
                                    const active = scopeFilter === tab;
                                    return (
                                        <button
                                            key={tab}
                                            type="button"
                                            onClick={() => setScopeFilter(tab)}
                                            className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize transition cursor-pointer ${
                                                active
                                                    ? theme
                                                        ? "bg-blue-600 text-white"
                                                        : "bg-[#9b001c] text-white"
                                                    : theme
                                                        ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                            }`}
                                        >
                                            {tab}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {filteredFunctionalities.length === 0 ? (
                            <EmptyState
                                title="No functionalities found"
                                description="Adjust your search or filter to configure role permissions."
                            />
                        ) : (
                            <>
                                <div className={`hidden md:block overflow-x-auto rounded-xl border ${theme ? "border-slate-800" : "border-slate-200"}`}>
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${theme ? "border-slate-800 bg-slate-800/60 text-slate-400" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                                                <th className="px-4 py-3">Functionality</th>
                                                {ACTIONS.map((action) => (
                                                    <th key={action.key} className="px-3 py-3 text-center w-20">
                                                        {action.label}
                                                    </th>
                                                ))}
                                                <th className="px-3 py-3 text-center w-20">All</th>
                                            </tr>
                                        </thead>
                                        <tbody className={`divide-y ${theme ? "divide-slate-800" : "divide-slate-100"}`}>
                                            {filteredFunctionalities.map((func) => {
                                                const actions = getActionsFor(selectedRoleCode, func.id);
                                                const allChecked = actions.view && actions.create && actions.edit && actions.delete;
                                                const Icon = ICON_OPTIONS.find((option) => option.key === func.icon)?.icon ?? ICON_OPTIONS[0].icon;
                                                return (
                                                    <tr key={func.id} className={theme ? "hover:bg-slate-800/40" : "hover:bg-slate-50/70"}>
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <span
                                                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${theme ? "bg-slate-800" : "bg-slate-100"}`}
                                                                    style={{ color: func.themeColor ?? undefined }}
                                                                >
                                                                    <Icon className="text-lg" aria-hidden="true" />
                                                                </span>
                                                                <div className="min-w-0">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <span className="font-semibold text-sm truncate">{func.name}</span>
                                                                        <span
                                                                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                                                                func.scope === "extra"
                                                                                    ? theme
                                                                                        ? "bg-purple-500/15 text-purple-300"
                                                                                        : "bg-purple-50 text-purple-700"
                                                                                    : theme
                                                                                        ? "bg-emerald-500/15 text-emerald-300"
                                                                                        : "bg-emerald-50 text-emerald-700"
                                                                            }`}
                                                                        >
                                                                            {func.scope === "extra" ? "Extra" : "Basic"}
                                                                        </span>
                                                                        {func.scope === "extra" && func.departmentName && (
                                                                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${theme ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"}`}>
                                                                                {func.departmentName}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className={`text-[11px] font-mono truncate ${mutedText}`}>{func.key}</p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        {ACTIONS.map((action) => (
                                                            <td key={action.key} className="px-3 py-3 text-center">
                                                                <div className="flex justify-center">
                                                                    <Checkbox
                                                                        checked={actions[action.key]}
                                                                        onChange={() => toggleAction(func.id, action.key)}
                                                                    />
                                                                </div>
                                                            </td>
                                                        ))}
                                                        <td className="px-3 py-3 text-center">
                                                            <div className="flex justify-center">
                                                                <Checkbox
                                                                    checked={allChecked}
                                                                    onChange={() => toggleRowAll(func.id, !allChecked)}
                                                                />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="space-y-3 md:hidden">
                                    {filteredFunctionalities.map((func) => {
                                        const actions = getActionsFor(selectedRoleCode, func.id);
                                        const allChecked = actions.view && actions.create && actions.edit && actions.delete;
                                        const Icon = ICON_OPTIONS.find((option) => option.key === func.icon)?.icon ?? ICON_OPTIONS[0].icon;
                                        return (
                                            <article
                                                key={func.id}
                                                className={`rounded-xl border p-3.5 space-y-3 ${theme ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50/50"}`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <span
                                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${theme ? "bg-slate-800" : "bg-white border border-slate-200"}`}
                                                            style={{ color: func.themeColor ?? undefined }}
                                                        >
                                                            <Icon className="text-lg" aria-hidden="true" />
                                                        </span>
                                                        <div className="min-w-0">
                                                            <h3 className="text-sm font-bold truncate">{func.name}</h3>
                                                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                                                    func.scope === "extra"
                                                                        ? theme ? "bg-purple-500/15 text-purple-300" : "bg-purple-50 text-purple-700"
                                                                        : theme ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"
                                                                }`}>
                                                                    {func.scope === "extra" ? "Extra" : "Basic"}
                                                                </span>
                                                                {func.scope === "extra" && func.departmentName && (
                                                                    <span className={`text-[11px] ${mutedText}`}>{func.departmentName}</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleRowAll(func.id, !allChecked)}
                                                        className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                                            allChecked
                                                                ? theme ? "bg-blue-600 text-white" : "bg-[#9b001c] text-white"
                                                                : theme ? "bg-slate-800 text-slate-300" : "bg-slate-200 text-slate-700"
                                                        }`}
                                                    >
                                                        {allChecked ? "Clear" : "All"}
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    {ACTIONS.map((action) => (
                                                        <div
                                                            key={action.key}
                                                            onClick={() => toggleAction(func.id, action.key)}
                                                            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                                                theme ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"
                                                            }`}
                                                        >
                                                            <span>{action.label}</span>
                                                            <span onClick={(event) => event.stopPropagation()}>
                                                                <Checkbox
                                                                    checked={actions[action.key]}
                                                                    onChange={() => toggleAction(func.id, action.key)}
                                                                />
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            </>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}
