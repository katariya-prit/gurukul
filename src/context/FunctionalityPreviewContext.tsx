import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Functionality } from "../pages/FunctionalityManager/types";

export type PreviewRoleCode = "HEAD100" | "SECHEAD101" | "STUDENT";

export interface FunctionalityPreviewState {
    functionalityId: number;
    key: string;
    name: string;
    scope: "basic" | "extra";
    departmentId: number | null;
    departmentName: string | null;
    previewRoleCode: PreviewRoleCode;
}

interface FunctionalityPreviewContextType {
    preview: FunctionalityPreviewState | null;
    startPreview: (functionality: Functionality, roleCode?: PreviewRoleCode) => void;
    setPreviewRole: (roleCode: PreviewRoleCode) => void;
    stopPreview: () => void;
}

const STORAGE_KEY = "fm_active_preview";

const FunctionalityPreviewContext = createContext<FunctionalityPreviewContextType | undefined>(undefined);

function readStoredPreview(): FunctionalityPreviewState | null {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as FunctionalityPreviewState;
        if (parsed && typeof parsed === "object" && typeof parsed.key === "string") {
            return parsed;
        }
        return null;
    } catch {
        return null;
    }
}

export function FunctionalityPreviewProvider({ children }: { children: ReactNode }) {
    const [preview, setPreview] = useState<FunctionalityPreviewState | null>(readStoredPreview);

    useEffect(() => {
        try {
            if (preview) {
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify(preview));
            } else {
                sessionStorage.removeItem(STORAGE_KEY);
            }
        } catch {
            return;
        }
    }, [preview]);

    const startPreview = useCallback((functionality: Functionality, roleCode: PreviewRoleCode = "HEAD100") => {
        setPreview({
            functionalityId: functionality.id,
            key: functionality.key,
            name: functionality.name,
            scope: functionality.scope ?? "basic",
            departmentId: functionality.departmentId ?? null,
            departmentName: functionality.departmentName ?? null,
            previewRoleCode: roleCode,
        });
    }, []);

    const setPreviewRole = useCallback((roleCode: PreviewRoleCode) => {
        setPreview((current) => (current ? { ...current, previewRoleCode: roleCode } : null));
    }, []);

    const stopPreview = useCallback(() => {
        setPreview(null);
    }, []);

    return (
        <FunctionalityPreviewContext.Provider value={{ preview, startPreview, setPreviewRole, stopPreview }}>
            {children}
        </FunctionalityPreviewContext.Provider>
    );
}

export function useFunctionalityPreview() {
    const context = useContext(FunctionalityPreviewContext);
    if (!context) {
        throw new Error("useFunctionalityPreview must be used within a FunctionalityPreviewProvider");
    }
    return context;
}
