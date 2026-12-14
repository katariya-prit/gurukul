import { useState } from "react";
import { LuEye, LuPuzzle, LuX } from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../theme/ThemeContext";
import { useSidebarView } from "../../context/SidebarViewContext";
import {
    useFunctionalityPreview,
    type PreviewRoleCode,
} from "../../context/FunctionalityPreviewContext";
import type { AuthUser } from "../../Types/Role-create";

const PREVIEW_ROLES: Array<{ code: PreviewRoleCode; label: string }> = [
    { code: "HEAD100", label: "Department Head" },
    { code: "SECHEAD101", label: "Section Head" },
    { code: "STUDENT", label: "Student" },
];

function isSuperAdminUser(): boolean {
    try {
        const raw = localStorage.getItem("user");
        if (!raw) return false;
        const parsed = JSON.parse(raw) as AuthUser;
        return parsed?.roleCode === "SUPER_ADMIN";
    } catch {
        return false;
    }
}

export default function FunctionalityPreviewBanner() {
    const { theme } = useTheme();
    const navigate = useNavigate();
    const { setActiveModule } = useSidebarView();
    const { preview, setPreviewRole, stopPreview } = useFunctionalityPreview();
    const [isSuperAdmin] = useState(isSuperAdminUser);

    if (!preview || !isSuperAdmin) {
        return null;
    }

    return (
        <div
            role="region"
            aria-label="Functionality preview mode"
            className={`border-b px-3 py-2.5 sm:px-6 ${
                theme
                    ? "border-blue-500/30 bg-blue-950/60 text-blue-100"
                    : "border-red-200 bg-red-50 text-slate-900"
            }`}
        >
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                            theme
                                ? "bg-blue-500/20 text-blue-200"
                                : "bg-[#9b001c] text-white"
                        }`}
                    >
                        <LuEye className="text-sm" />
                        Preview Mode
                    </span>
                    <span className="text-xs sm:text-sm font-semibold truncate">
                        {preview.name}
                        {preview.scope === "extra" && preview.departmentName
                            ? ` (${preview.departmentName})`
                            : ""}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-semibold ${theme ? "text-blue-200/80" : "text-slate-600"}`}>
                        View as:
                    </span>
                    <div className="flex flex-wrap gap-1">
                        {PREVIEW_ROLES.map((role) => {
                            const active = preview.previewRoleCode === role.code;
                            return (
                                <button
                                    key={role.code}
                                    type="button"
                                    onClick={() => setPreviewRole(role.code)}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                                        active
                                            ? theme
                                                ? "bg-blue-600 text-white"
                                                : "bg-[#9b001c] text-white"
                                            : theme
                                                ? "bg-slate-800/80 text-slate-300 hover:bg-slate-700"
                                                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                                    }`}
                                >
                                    {role.label}
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveModule("functionality-manager");
                            navigate(`/dashboard/functionality-manager/${preview.scope}`);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                            theme
                                ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                    >
                        <LuPuzzle className="text-xs" />
                        Manager
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            stopPreview();
                            setActiveModule("functionality-manager");
                            navigate(`/dashboard/functionality-manager/${preview.scope}`);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                            theme
                                ? "bg-red-500/20 text-red-200 hover:bg-red-500/30"
                                : "bg-slate-900 text-white hover:bg-slate-800"
                        }`}
                    >
                        <LuX className="text-xs" />
                        Exit Preview
                    </button>
                </div>
            </div>
        </div>
    );
}
