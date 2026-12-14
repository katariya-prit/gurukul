import { useEffect, useState } from "react";
import type { DepartmentOption, Functionality, FunctionalityInput, FunctionalityScope } from "../types";
import { slugify } from "../utils/slugify";
import { fieldClass } from "./styles";
import { useTheme } from "../../../components/theme/ThemeContext";
import DescriptionInput from "../../../components/common/DescriptionInput";
import Button from "../../../components/common/Button";
import SearchableDropdown from "../../../components/common/SearchableDropdown";
import Modal from "./Modal";
import IconPicker from "./IconPicker";
import ColorPicker from "./ColorPicker";
import EvaluatorSegmented from "./EvaluatorSegmented";

interface FunctionalityFormModalProps {
    open: boolean;
    functionality: Functionality | null;
    defaultScope?: FunctionalityScope;
    departments: DepartmentOption[];
    onClose: () => void;
    onSave: (input: FunctionalityInput) => Promise<void>;
}

const createInitialForm = (scope: FunctionalityScope): FunctionalityInput => ({
    name: "",
    key: "",
    description: "",
    icon: "puzzle",
    themeColor: "#6366f1",
    evaluatorType: "teacher",
    scope,
    departmentId: null,
    isActive: true,
});

export default function FunctionalityFormModal({
    open,
    functionality,
    defaultScope = "basic",
    departments,
    onClose,
    onSave,
}: FunctionalityFormModalProps) {
    const { theme } = useTheme();
    const [form, setForm] = useState<FunctionalityInput>(() => createInitialForm(defaultScope));
    const [departmentError, setDepartmentError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!open) return;
        setDepartmentError(null);
        setForm(
            functionality
                ? {
                    name: functionality.name,
                    key: functionality.key,
                    description: functionality.description,
                    icon: functionality.icon,
                    themeColor: functionality.themeColor,
                    evaluatorType: functionality.evaluatorType,
                    scope: functionality.scope ?? "basic",
                    departmentId: functionality.departmentId ?? null,
                    isActive: functionality.isActive,
                }
                : createInitialForm(defaultScope)
        );
    }, [defaultScope, functionality, open]);

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (form.scope === "extra" && !form.departmentId) {
            setDepartmentError("Select a personal department for this extra functionality.");
            return;
        }
        setDepartmentError(null);
        setSaving(true);
        try {
            await onSave({
                ...form,
                departmentId: form.scope === "extra" ? form.departmentId : null,
            });
            onClose();
        } finally {
            setSaving(false);
        }
    };

    const departmentOptions = departments.map((dept) => ({
        value: dept.id,
        label: dept.name,
    }));

    return (
        <Modal
            title={functionality ? "Edit functionality" : "Add functionality"}
            open={open}
            onClose={onClose}
            size="lg"
        >
            <form className="space-y-5" onSubmit={(event) => void submit(event)}>
                <div>
                    <span className="block text-sm font-medium mb-1.5">Functionality Type</span>
                    <div className="grid grid-cols-2 gap-2">
                        {(
                            [
                                { value: "basic", label: "Basic", hint: "Set across departments" },
                                { value: "extra", label: "Extra", hint: "Personal department" },
                            ] as const
                        ).map((option) => {
                            const active = form.scope === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => {
                                        setDepartmentError(null);
                                        setForm((current) => ({
                                            ...current,
                                            scope: option.value,
                                            departmentId: option.value === "basic" ? null : current.departmentId,
                                        }));
                                    }}
                                    className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                                        active
                                            ? theme
                                                ? "border-blue-500 bg-blue-500/15 text-blue-200"
                                                : "border-[#9b001c] bg-red-50 text-[#9b001c]"
                                            : theme
                                                ? "border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-600"
                                                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                                    }`}
                                >
                                    <span className="text-sm font-bold">{option.label}</span>
                                    <span className="text-[11px] opacity-75">{option.hint}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
                {form.scope === "extra" && (
                    <div>
                        <SearchableDropdown
                            label="Personal Department"
                            placeholder="Select personal department"
                            searchPlaceholder="Search departments..."
                            options={departmentOptions}
                            selectedValue={form.departmentId ?? ""}
                            required
                            onSelect={(value) => {
                                setDepartmentError(null);
                                setForm((current) => ({
                                    ...current,
                                    departmentId: Number(value) || null,
                                }));
                            }}
                        />
                        {departmentError && (
                            <p className="mt-1 text-xs font-medium text-red-500">{departmentError}</p>
                        )}
                    </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium">
                        Name
                        <input
                            required
                            value={form.name}
                            onChange={(event) =>
                                setForm((current) => ({
                                    ...current,
                                    name: event.target.value,
                                    ...(!functionality ? { key: slugify(event.target.value) } : {}),
                                }))
                            }
                            className={`${fieldClass(theme)} mt-1.5 min-h-[44px] text-base sm:text-sm`}
                        />
                    </label>
                    <label className="text-sm font-medium">
                        Key
                        <input
                            required
                            pattern="[a-z0-9_]+"
                            value={form.key}
                            readOnly={Boolean(functionality)}
                            onChange={(event) =>
                                setForm((current) => ({ ...current, key: slugify(event.target.value) }))
                            }
                            className={`${fieldClass(theme)} mt-1.5 min-h-[44px] text-base sm:text-sm ${
                                functionality ? "opacity-70" : ""
                            }`}
                        />
                    </label>
                </div>
                <DescriptionInput
                    label="Description"
                    value={form.description ?? ""}
                    onChange={(event) =>
                        setForm((current) => ({ ...current, description: event.target.value }))
                    }
                    rows={3}
                />
                <IconPicker
                    value={form.icon ?? ""}
                    onChange={(icon) => setForm((current) => ({ ...current, icon }))}
                />
                <ColorPicker
                    value={form.themeColor ?? "#6366f1"}
                    onChange={(themeColor) => setForm((current) => ({ ...current, themeColor }))}
                />
                <EvaluatorSegmented
                    value={form.evaluatorType}
                    onChange={(evaluatorType) => setForm((current) => ({ ...current, evaluatorType }))}
                />
                <label className="flex items-center gap-3 text-sm font-medium">
                    <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(event) =>
                            setForm((current) => ({ ...current, isActive: event.target.checked }))
                        }
                        className="h-5 w-5 accent-blue-600 rounded"
                    />
                    Active
                </label>
                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-inherit px-4 py-2.5 text-sm font-semibold transition hover:bg-black/5 dark:hover:bg-white/5"
                    >
                        Cancel
                    </button>
                    <Button
                        type="submit"
                        isLoading={saving}
                        loadingText="Saving..."
                        className="min-h-[44px]"
                    >
                        {functionality ? "Save changes" : "Create functionality"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
