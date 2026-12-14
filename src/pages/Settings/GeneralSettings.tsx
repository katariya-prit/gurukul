import { useState } from "react";
import { useTheme } from "../../components/theme/ThemeContext";
import { LuSlidersHorizontal, LuSave, LuVolume2 } from "react-icons/lu";
import { toast } from "sonner";
import { playNotificationChime } from "../../services/notificationService";

export default function GeneralSettings() {
  const { theme } = useTheme();
  const [appName, setAppName] = useState("Gurukul Portal");
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(120);
  const [enableSoundNotifications, setEnableSoundNotifications] = useState(() => {
    return localStorage.getItem("settings_sound_enabled") !== "false";
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("settings_sound_enabled", String(enableSoundNotifications));
    toast.success("Settings preferences saved successfully");
  };

  const handleTestSound = () => {
    playNotificationChime();
    toast.info("Playing notification audio (Notify.mp3)");
  };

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
          <LuSlidersHorizontal className="text-2xl" />
        </div>
        <div>
          <h1
            className={`text-xl font-bold tracking-tight ${
              theme ? "text-white" : "text-slate-900"
            }`}
          >
            General Settings
          </h1>
          <p className={`text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
            Configure system brand, notification behaviors, and session policies
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className={`p-6 rounded-2xl border space-y-5 ${
          theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div className="space-y-1.5">
          <label
            className={`block text-xs font-semibold uppercase tracking-wider ${
              theme ? "text-slate-300" : "text-slate-700"
            }`}
          >
            Portal Application Name
          </label>
          <input
            type="text"
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            className={`w-full max-w-md px-4 py-2.5 rounded-xl text-sm border outline-none transition-all ${
              theme
                ? "bg-slate-800/80 border-slate-700 text-slate-200 focus:border-blue-500"
                : "bg-slate-50 border-slate-200 text-slate-800 focus:border-[#9b001c]"
            }`}
          />
        </div>

        <div className="space-y-1.5">
          <label
            className={`block text-xs font-semibold uppercase tracking-wider ${
              theme ? "text-slate-300" : "text-slate-700"
            }`}
          >
            Inactivity Session Timeout (Minutes)
          </label>
          <input
            type="number"
            min={15}
            max={720}
            value={sessionTimeoutMinutes}
            onChange={(e) => setSessionTimeoutMinutes(Number(e.target.value))}
            className={`w-full max-w-md px-4 py-2.5 rounded-xl text-sm border outline-none transition-all ${
              theme
                ? "bg-slate-800/80 border-slate-700 text-slate-200 focus:border-blue-500"
                : "bg-slate-50 border-slate-200 text-slate-800 focus:border-[#9b001c]"
            }`}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <input
              id="sound-chime-toggle"
              type="checkbox"
              checked={enableSoundNotifications}
              onChange={(e) => setEnableSoundNotifications(e.target.checked)}
              className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
            />
            <label
              htmlFor="sound-chime-toggle"
              className={`text-sm font-medium cursor-pointer ${
                theme ? "text-slate-300" : "text-slate-700"
              }`}
            >
              Enable real-time notification audio chime (Notify.mp3)
            </label>
          </div>

          <button
            type="button"
            onClick={handleTestSound}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
              theme
                ? "bg-slate-800 border-slate-700 text-blue-300 hover:bg-slate-700"
                : "bg-slate-50 border-slate-200 text-[#9b001c] hover:bg-red-50"
            }`}
          >
            <LuVolume2 className="text-sm" />
            Test Sound
          </button>
        </div>

        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <button
            type="submit"
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-md ${
              theme
                ? "bg-blue-600 text-white hover:bg-blue-500 shadow-blue-900/30"
                : "bg-[#9b001c] text-white hover:bg-red-800 shadow-red-900/20"
            }`}
          >
            <LuSave className="text-sm" />
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
