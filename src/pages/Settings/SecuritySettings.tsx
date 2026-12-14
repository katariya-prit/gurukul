import { useTheme } from "../../components/theme/ThemeContext";
import { LuShieldCheck, LuLock } from "react-icons/lu";

export default function SecuritySettings() {
  const { theme } = useTheme();

  return (
    <div className="w-full space-y-6 pb-12">
      <div
        className={`flex items-center gap-3 p-5 rounded-2xl border ${
          theme
            ? "bg-slate-900/70 border-slate-800 backdrop-blur-md"
            : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div
          className={`p-2.5 rounded-xl ${
            theme
              ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
              : "bg-red-50 text-[#9b001c] border border-red-100"
          }`}
        >
          <LuShieldCheck className="text-2xl" />
        </div>
        <div>
          <h1
            className={`text-xl font-bold tracking-tight ${
              theme ? "text-white" : "text-slate-900"
            }`}
          >
            Security & Access Policies
          </h1>
          <p className={`text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
            Configure role based access controls, session cookies, and login security
          </p>
        </div>
      </div>

      <div
        className={`p-6 rounded-2xl border space-y-4 ${
          theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <LuLock className={theme ? "text-blue-400" : "text-[#9b001c]"} />
          <span>Session & Cookie Protection</span>
        </div>
        <p className={`text-xs ${theme ? "text-slate-400" : "text-slate-600"}`}>
          Session cookies are governed by HttpOnly, SameSite=Lax, and secure transport policies. Tokens are never stored in client localStorage.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
          <div
            className={`p-4 rounded-xl border ${
              theme ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200"
            }`}
          >
            <span className={`block text-xs font-semibold ${theme ? "text-slate-300" : "text-slate-700"}`}>
              Strict RBAC Module Checks
            </span>
            <span className="block text-xs text-emerald-500 mt-1 font-bold">
              Enforced on all API routes & frontend views
            </span>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              theme ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200"
            }`}
          >
            <span className={`block text-xs font-semibold ${theme ? "text-slate-300" : "text-slate-700"}`}>
              Direct Message Sandboxing
            </span>
            <span className="block text-xs text-emerald-500 mt-1 font-bold">
              Scoped strictly to group members and authorized roles
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
