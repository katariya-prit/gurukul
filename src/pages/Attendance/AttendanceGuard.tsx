import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useFunctionalityPreview } from "../../context/FunctionalityPreviewContext";
import { getAttendanceAccess, subscribeAttendanceUpdates } from "../../services/attendanceService";
import type { AuthUser } from "../../Types/Role-create";

interface AttendanceGuardProps {
    mode: "my" | "manage";
}

function getStoredUser(): AuthUser | null {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as AuthUser;
        return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
        return null;
    }
}

export default function AttendanceGuard({ mode }: AttendanceGuardProps) {
    const { preview } = useFunctionalityPreview();
    const [, setVersion] = useState(0);

    useEffect(() => {
        return subscribeAttendanceUpdates(() => setVersion((v) => v + 1));
    }, []);

    const user = getStoredUser();
    if (!user) return <Navigate to="/login" replace />;

    const access = getAttendanceAccess(user, preview);
    const allowed = mode === "my" ? access.canViewMyAttendance : access.canManageAttendance;

    if (!allowed) {
        return <Navigate to="/dashboard/unauthorized" replace />;
    }

    return <Outlet />;
}
