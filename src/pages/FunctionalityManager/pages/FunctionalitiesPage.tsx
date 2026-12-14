import { useEffect, useMemo, useState } from "react";
import { LuPlus, LuSearch, LuX } from "react-icons/lu";
import { toast } from "sonner";
import Button from "../../../components/common/Button";
import SearchableDropdown from "../../../components/common/SearchableDropdown";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import FunctionalityCard from "../components/FunctionalityCard";
import FunctionalityFormModal from "../components/FunctionalityFormModal";
import PageHeader from "../components/PageHeader";
import SkeletonList from "../components/SkeletonList";
import { useFunctionalities } from "../hooks/useFunctionalities";
import { functionalityManagerService } from "../services/functionalityManagerService";
import { useTheme } from "../../../components/theme/ThemeContext";
import type { DepartmentOption, Functionality, FunctionalityInput, FunctionalityScope } from "../types";

interface FunctionalitiesPageProps {
    scope?: FunctionalityScope;
}

export default function FunctionalitiesPage({ scope = "basic" }: FunctionalitiesPageProps) {
    const { theme } = useTheme();
    const { functionalities, loading, error, reload, save, setActive } = useFunctionalities();
    const [departments, setDepartments] = useState<DepartmentOption[]>([]);
    const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");
    const [inputValue, setInputValue] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [editing, setEditing] = useState<Functionality | null>(null);
    const [modalOpen, setModalOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;
        void functionalityManagerService.getDepartments().then((list) => {
            if (!cancelled) setDepartments(list);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        setSelectedDepartmentId("");
    }, [scope]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedQuery(inputValue);
        }, 300);
        return () => clearTimeout(timer);
    }, [inputValue]);

    const filtered = useMemo(
        () =>
            functionalities.filter((entry) => {
                if ((entry.scope ?? "basic") !== scope) return false;
                if (scope === "extra" && selectedDepartmentId && String(entry.departmentId ?? "") !== selectedDepartmentId) {
                    return false;
                }
                return `${entry.name} ${entry.key} ${entry.description ?? ""} ${entry.departmentName ?? ""}`
                    .toLowerCase()
                    .includes(debouncedQuery.toLowerCase());
            }),
        [debouncedQuery, functionalities, scope, selectedDepartmentId]
    );

    const saveFunctionality = async (input: FunctionalityInput) => {
        try {
            await save(input, editing?.id);
            toast.success(editing ? "Functionality updated." : "Functionality created.");
        } catch (saveError) {
            toast.error(saveError instanceof Error ? saveError.message : "Could not save functionality.");
            throw saveError;
        }
    };

    const isExtra = scope === "extra";
    const departmentFilterOptions = [
        { value: "", label: "All Departments" },
        ...departments.map((dept) => ({ value: String(dept.id), label: dept.name })),
    ];

    return (
        <div className="w-full min-w-0">
            <PageHeader
                title={isExtra ? "Extra Functionalities" : "Basic Functionalities"}
                description={
                    isExtra
                        ? "Personal department-specific works and functionalities tailored for an individual department."
                        : "Common department works and functionalities that can be enabled across departments you create."
                }
                actions={
                    <Button
                        leftIcon={<LuPlus />}
                        onClick={() => {
                            setEditing(null);
                            setModalOpen(true);
                        }}
                        className="w-full sm:w-auto"
                    >
                        {isExtra ? "Add Extra Functionality" : "Add Basic Functionality"}
                    </Button>
                }
            />

            <div className={`mb-6 grid gap-3 ${isExtra ? "grid-cols-1 sm:grid-cols-2 lg:max-w-2xl" : "max-w-md"}`}>
                <div className="relative flex h-11 w-full items-center">
                    <LuSearch
                        className={`pointer-events-none absolute left-3.5 text-base ${
                            theme ? "text-gray-400" : "text-neutral-400"
                        }`}
                        aria-hidden="true"
                    />
                    <input
                        type="text"
                        value={inputValue}
                        onChange={(event) => setInputValue(event.target.value)}
                        placeholder={isExtra ? "Search extra functionalities..." : "Search basic functionalities..."}
                        aria-label="Search functionalities"
                        className={`h-11 w-full rounded-xl border pl-10 pr-9 text-base transition-all duration-200 outline-none sm:text-sm ${
                            theme
                                ? "bg-gray-800 text-white border-gray-700 hover:border-gray-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
                                : "bg-neutral-50 text-neutral-900 border-neutral-200 hover:border-neutral-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        }`}
                    />
                    {inputValue && (
                        <button
                            type="button"
                            onClick={() => {
                                setInputValue("");
                                setDebouncedQuery("");
                            }}
                            aria-label="Clear search"
                            className={`absolute right-3 inline-flex h-5 w-5 items-center justify-center rounded-full text-xs transition ${
                                theme ? "text-gray-400 hover:text-white" : "text-neutral-400 hover:text-neutral-900"
                            }`}
                        >
                            <LuX className="h-4 w-4" />
                        </button>
                    )}
                </div>
                {isExtra && (
                    <SearchableDropdown
                        placeholder="Filter by personal department"
                        searchPlaceholder="Search departments..."
                        options={departmentFilterOptions}
                        selectedValue={selectedDepartmentId}
                        onSelect={(val) => setSelectedDepartmentId(String(val))}
                        triggerClassName="h-11"
                    />
                )}
            </div>

            {loading ? (
                <SkeletonList />
            ) : error ? (
                <ErrorState message={error} onRetry={() => void reload()} />
            ) : filtered.length === 0 ? (
                <EmptyState
                    title={debouncedQuery || selectedDepartmentId ? "No matches" : isExtra ? "No extra functionalities yet" : "No basic functionalities yet"}
                    description={
                        debouncedQuery || selectedDepartmentId
                            ? "Try another search or department filter."
                            : isExtra
                                ? "Add an extra functionality for a personal department."
                                : "Add a basic functionality that can be enabled across departments."
                    }
                />
            ) : (
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                    {filtered.map((functionality) => (
                        <div key={functionality.id} className="relative min-w-0 max-w-full">
                            <FunctionalityCard
                                functionality={functionality}
                                onToggle={setActive}
                                onEdit={(entry) => {
                                    setEditing(entry);
                                    setModalOpen(true);
                                }}
                            />
                        </div>
                    ))}
                </div>
            )}

            <FunctionalityFormModal
                open={modalOpen}
                functionality={editing}
                defaultScope={scope}
                departments={departments}
                onClose={() => setModalOpen(false)}
                onSave={saveFunctionality}
            />
        </div>
    );
}
