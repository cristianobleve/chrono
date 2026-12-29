"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Sliders,
  Database,
  Users,
  Settings2,
  Building2,
  Trash2,
  Lock,
  ArrowLeft,
  KeyRound,
  Mail,
  Workflow,
} from "lucide-react";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation } from "@/i18n";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  locked?: boolean;
}

function useSettingsNavGroups() {
  const { workspace } = useLinearStore();
  const { t, tr } = useTranslation();
  const isAssociato = workspace?.role === "member" || workspace?.role === "guest";

  const personalItems: NavItem[] = [
    { label: tr("Profile", "Profilo"), href: "/settings/general", icon: <Settings2 className="w-4 h-4" /> },
    { label: t.settingsSidebar.preferences, href: "/settings/preferences", icon: <Sliders className="w-4 h-4" /> },
  ];

  const systemItems: NavItem[] = [
    { label: tr("Workspace", "Workspace"), href: "/settings/workspace", icon: <Building2 className="w-4 h-4" /> },
    { label: tr("Agents and API", "Agenti e API"), href: "/settings/ai", icon: <KeyRound className="w-4 h-4" /> },
    { label: tr("Nodes and Plugins", "Nodes e Plugin"), href: "/settings/nodes", icon: <Workflow className="w-4 h-4" /> },
    { label: tr("Data and Backup", "Dati e Backup"), href: "/settings/database", icon: <Database className="w-4 h-4" /> },
    { label: tr("Email Templates", "Template Email"), href: "/email-preview", icon: <Mail className="w-4 h-4" /> },
  ];

  const secondaryItems: NavItem[] = [
    {
      label: tr("Members", "Collaboratori"),
      href: "/settings/members",
      icon: <Users className="w-4 h-4" />,
      locked: isAssociato,
    },
    { label: t.settingsSidebar.trash, href: "/trash", icon: <Trash2 className="w-4 h-4 text-red-400" /> },
  ];

  return { personalItems, systemItems, secondaryItems };
}

export const SettingsSidebar: React.FC = () => {
  const pathname = usePathname();
  const { t, tr } = useTranslation();
  const { personalItems, systemItems, secondaryItems } = useSettingsNavGroups();

  const renderGroup = (title: string, items: NavItem[]) => (
    <div className="flex flex-col gap-1">
      <div className="px-2.5 py-1 text-[11px] font-medium text-zinc-500">
        {title}
      </div>
      <nav className="flex flex-col gap-0.5" aria-label={title}>
        {items.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "min-h-[36px] px-2.5 py-2 rounded-[8px] font-medium transition-colors text-xs flex items-center justify-between gap-2.5",
                isActive
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={cn(isActive ? "text-zinc-950" : "text-zinc-500")}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
              {item.locked && (
                <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-white/10 text-zinc-500 font-medium">
                  <Lock className="w-2.5 h-2.5" />
                  <span>{t.settingsSidebar.adminBadge}</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="p-4 flex flex-col gap-5 w-full select-none text-xs">
      <Link
        href="/projects"
        className="min-h-[36px] px-3 py-2 rounded-[8px] bg-[#131317] border border-white/10 text-zinc-300 hover:text-white hover:border-white/20 transition-colors flex items-center gap-2 text-xs font-medium cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{tr("Back to projects", "Torna ai progetti")}</span>
      </Link>

      {renderGroup(tr("Account", "Account"), personalItems)}
      {renderGroup(tr("Workspace and System", "Workspace e Sistema"), systemItems)}

      <div className="pt-3 border-t border-white/10">
        {renderGroup(tr("More", "Altro"), secondaryItems)}
      </div>
    </div>
  );
};

export const SettingsMobileNav: React.FC = () => {
  const pathname = usePathname();
  const { tr } = useTranslation();
  const { personalItems, systemItems, secondaryItems } = useSettingsNavGroups();
  const allItems = [...personalItems, ...systemItems, ...secondaryItems];

  return (
    <div className="md:hidden w-full border-b border-white/10 bg-[#09090b] px-4 py-2.5 shrink-0">
      <nav
        aria-label={tr("Settings menu", "Menu Impostazioni")}
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-fine"
      >
        {allItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "min-h-[44px] px-3 py-2 rounded-[8px] text-xs font-medium whitespace-nowrap inline-flex items-center gap-2 shrink-0 transition-colors border",
                isActive
                  ? "bg-white text-zinc-950 border-white font-semibold"
                  : "bg-[#121216] text-zinc-400 border-white/10 hover:text-white"
              )}
            >
              <span className={cn(isActive ? "text-zinc-950" : "text-zinc-500")}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
