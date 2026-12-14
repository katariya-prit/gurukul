import { useState } from "react";
import { IoChatboxOutline, IoChevronForward, IoCreateOutline, IoLinkOutline, IoPeopleOutline, IoPersonAddOutline, IoShieldCheckmarkOutline, IoTimeOutline } from "react-icons/io5";
import { SettingRow } from "../../ui/SettingRow";
import { DialogShell } from "../../ui/DialogShell";
import { RadioRow } from "../../ui/RadioRow";
import type { SharedSettings } from "../../types";
import type { InfoCtx } from "./infoTypes";

type ChoiceKey = "add_members" | "share_invite" | "approve_new" | "send_messages" | "send_history" | "edit_settings";

export function InfoPermissions({ c }: { c: InfoCtx }) {
    const { dark, cv, surface, subText, activeChatGroup: activeGroup, meAdmin, adminMembers } = c;
    const [choice, setChoice] = useState<ChoiceKey | null>(null);

    if (!meAdmin) return null;

    const valueFor = (key: ChoiceKey): "everyone" | "admins" | boolean => {
        if (!activeGroup) return key === "approve_new" ? false : "everyone";
        if (key === "approve_new") return activeGroup.settings.approve_new;
        if (key === "add_members") return activeGroup.settings.add_members;
        if (key === "share_invite") return activeGroup.settings.share_invite;
        if (key === "send_messages") return activeGroup.settings.send_messages;
        if (key === "send_history") return activeGroup.settings.send_history;
        return activeGroup.settings.edit_settings;
    };

    const label = (text: string) => <p className={`px-6 pt-5 pb-1 text-xs font-semibold ${subText}`}>{text}</p>;
    const currentLabel = (key: ChoiceKey) => {
        const value = valueFor(key);
        if (typeof value === "boolean") return value ? "On" : "Off";
        return value === "admins" ? "Only admins" : "Everyone";
    };

    const choicePatch = (key: ChoiceKey, value: "everyone" | "admins" | boolean): Partial<SharedSettings> => {
        if (key === "approve_new") return { approveNew: value === true };
        if (key === "add_members") return { membersAdd: value === "everyone" };
        if (key === "share_invite") return { membersInvite: value === "everyone" };
        if (key === "send_messages") return { onlyAdminsSend: value === "admins" };
        if (key === "send_history") return { sendHistory: value === "everyone" };
        return { membersEditSettings: value === "everyone" };
    };

    const row = (key: ChoiceKey, icon: React.ReactNode, title: string) => (
        <SettingRow
            dark={dark}
            icon={icon}
            title={title}
            subtitle={currentLabel(key)}
            onClick={() => setChoice(key)}
            trailing={<IoChevronForward className={subText} />}
        />
    );

    const choiceOptions: Array<"everyone" | "admins" | boolean> =
        choice === "approve_new" ? [true, false] : ["everyone", "admins"];

    return (
        <div className={`${surface} min-h-full pb-6`}>
            {activeGroup && (
                <p className={`px-6 pt-4 pb-1 text-xs ${subText}`}>{activeGroup.name}</p>
            )}
            {label("Joining the group")}
            <div className="px-2">
                {row("add_members", <IoPersonAddOutline />, "Add new members")}
                {row("share_invite", <IoLinkOutline />, "Share group invite")}
                {row("approve_new", <IoShieldCheckmarkOutline />, "Require admin approval")}
            </div>
            {label("Messaging")}
            <div className="px-2">
                {row("send_messages", <IoChatboxOutline />, "Send new messages")}
                {row("send_history", <IoTimeOutline />, "Send message history")}
            </div>
            {label("Managing the group")}
            <div className="px-2">
                {row("edit_settings", <IoCreateOutline />, "Edit group settings")}
                <SettingRow
                    dark={dark}
                    icon={<IoPeopleOutline />}
                    title="Group admins"
                    subtitle={adminMembers.length ? adminMembers.map((member) => member.name).join(", ").slice(0, 180) : "No admins"}
                    onClick={() => c.setInfoView("admins")}
                    trailing={<IoChevronForward className={subText} />}
                />
            </div>
            {choice && (
                <DialogShell
                    dark={dark}
                    title={choice === "approve_new" ? "Require admin approval" : "Choose who"}
                    onClose={() => setChoice(null)}
                >
                    <div role="radiogroup" className="pb-3">
                        {choiceOptions.map((option) => (
                            <RadioRow
                                key={String(option)}
                                dark={dark}
                                accent={cv.accent}
                                label={typeof option === "boolean" ? (option ? "On" : "Off") : option === "admins" ? "Only admins" : "Everyone"}
                                selected={valueFor(choice) === option}
                                onClick={() => {
                                    c.onSetPermission(choicePatch(choice, option));
                                    setChoice(null);
                                }}
                            />
                        ))}
                    </div>
                </DialogShell>
            )}
        </div>
    );
}

export default InfoPermissions;
