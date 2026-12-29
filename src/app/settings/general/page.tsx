"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation } from "@/i18n";
import { isDesktopApp } from "@/lib/desktop";
import { hasRemoteApiBackend } from "@/lib/cloudConfig";
import { InternalIdBadge } from "@/components/ui/InternalIdBadge";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { removeLocalAvatar, saveLocalAvatar, uploadMediaFile } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import { performClientSignOut } from "@/lib/authClient";
import { KeyRound, LogOut, Trash2, Upload, ExternalLink } from "lucide-react";

export default function SettingsGeneralPage() {
  const { tr } = useTranslation();
  const { workspace, currentUser, updateCurrentUser, addToast } = useLinearStore();

  const roleDisplay = useMemo<Record<string, string>>(
    () => ({
      owner: "Owner",
      admin: "Admin",
      member: tr("Member", "Collaboratore"),
      guest: tr("Guest", "Ospite"),
    }),
    [tr]
  );

  const [name, setName] = useState(currentUser.name || "");
  const [username, setUsername] = useState(currentUser.username || "");
  const [email, setEmail] = useState(currentUser.email || "");
  const [title, setTitle] = useState(currentUser.title || "");
  const [location, setLocation] = useState(currentUser.location || "");
  const [bio, setBio] = useState(currentUser.bio || "");
  const [avatarUrl, setAvatarUrl] = useState<string>(currentUser.avatarUrl || currentUser.avatar || "");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [hasCloudSession, setHasCloudSession] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(currentUser.name || "");
    setUsername(currentUser.username || "");
    setEmail(currentUser.email || "");
    setTitle(currentUser.title || "");
    setLocation(currentUser.location || "");
    setBio(currentUser.bio || "");
    setAvatarUrl(currentUser.avatarUrl || currentUser.avatar || "");
  }, [
    currentUser.name,
    currentUser.username,
    currentUser.email,
    currentUser.title,
    currentUser.location,
    currentUser.bio,
    currentUser.avatarUrl,
    currentUser.avatar,
  ]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setHasCloudSession(Boolean(data.session?.user));
    });
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (file.size > 5 * 1024 * 1024) {
      addToast({
        title: tr("File too large", "File troppo grande"),
        description: tr("Selected image exceeds the 5 MB limit.", "L'immagine selezionata supera il limite di 5 MB."),
        type: "warning",
      });
      return;
    }

    if (hasRemoteApiBackend()) {
      setIsUploadingAvatar(true);
      try {
        const uploaded = await uploadMediaFile(file, { kind: "avatar" });
        setAvatarUrl(uploaded.url);
        updateCurrentUser({ avatarUrl: uploaded.url });
        addToast({
          title: tr("Profile photo updated", "Foto profilo aggiornata"),
          description: tr("Image uploaded and optimized on Chrono.", "Immagine caricata e ottimizzata su Chrono."),
          type: "success",
        });
        return;
      } catch {
        addToast({
          title: tr("Upload failed", "Upload non riuscito"),
          description: tr("Unable to upload image to the server.", "Impossibile caricare l'immagine sul server."),
          type: "error",
        });
      } finally {
        setIsUploadingAvatar(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      void saveLocalAvatar(currentUser.id || "user-1", reader.result)
        .then((localRef) => {
          setAvatarUrl(localRef);
          updateCurrentUser({ avatarUrl: localRef });
          addToast({
            title: tr("Profile photo updated", "Foto profilo aggiornata"),
            description: tr("Image saved to local storage.", "Immagine salvata nell'archivio locale."),
            type: "success",
          });
        })
        .catch(() => {
          addToast({
            title: tr("Upload failed", "Caricamento non riuscito"),
            description: tr("Your browser could not save the image.", "Il browser non ha potuto salvare l'immagine."),
            type: "error",
          });
        });
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) return;
    setIsSaving(true);
    updateCurrentUser({
      name: name.trim(),
      username: username.trim().replace(/^@+/, ""),
      email: email.trim(),
      title: title.trim() || null,
      location: location.trim() || null,
      bio: bio.trim() || null,
      avatarUrl: avatarUrl.trim() || null,
    });
    setTimeout(() => {
      setIsSaving(false);
      addToast({
        title: tr("Profile saved", "Profilo salvato"),
        description: tr("Profile changes have been applied.", "Le modifiche al profilo sono state applicate."),
        type: "success",
      });
    }, 200);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError(tr("Password must contain at least 8 characters.", "La password deve contenere almeno 8 caratteri."));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(tr("Passwords do not match.", "Le due password non corrispondono."));
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPasswordError(error.message || tr("Unable to update password.", "Impossibile aggiornare la password."));
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      addToast({
        title: tr("Password updated", "Password aggiornata"),
        description: tr("Your new sign-in credentials are active.", "Le nuove credenziali di accesso sono attive."),
        type: "success",
      });
    } catch {
      setPasswordError(tr("Error updating password.", "Errore durante l'aggiornamento della password."));
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const workspaceRoleKey = (workspace?.role || currentUser.role || "owner").toLowerCase();
  const roleLabel = roleDisplay[workspaceRoleKey] || workspaceRoleKey;
  const cleanHandle = (username || currentUser.username || tr("user", "utente")).replace(/^@+/, "");
  const previewAvatarUrl = avatarUrl ? resolveClientMediaUrl(avatarUrl) || avatarUrl : "";

  return (
    <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-10 text-ink select-none pb-24">
      <header className="flex flex-col gap-1 border-b border-white/10 pb-5">
        <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
          {tr("Profile and Account", "Profilo e Account")}
        </h1>
        <p className="text-xs text-zinc-400 max-w-[65ch]">
          {tr("Manage public identity, profile image, and account credentials.", "Gestisci identità pubblica, immagine profilo e credenziali di accesso al tuo account.")}
        </p>
      </header>

      <form onSubmit={handleSaveProfile} className="flex flex-col gap-8">
        {/* Avatar & Summary Row */}
        <section className="flex flex-col gap-5 pb-8 border-b border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <UserAvatar
                name={name}
                avatarUrl={avatarUrl}
                size="xl"
                className="w-16 h-16 rounded-[12px] text-xl border border-white/15 shrink-0"
              />
              <div className="flex flex-col min-w-0 gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-white text-sm truncate">
                    {name || tr("User", "Utente")}
                  </span>
                  <InternalIdBadge
                    id={currentUser.identifier || "USR-1"}
                    internalId={currentUser.internalId || "usr_01"}
                    size="xs"
                  />
                  <span className="px-2 py-0.5 rounded-[6px] bg-white/[0.06] border border-white/10 text-[11px] font-medium text-zinc-300">
                    {roleLabel}
                  </span>
                </div>
                <Link
                  href={`/u/@${encodeURIComponent(cleanHandle)}`}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors font-mono w-fit"
                >
                  <span>@{cleanHandle}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 hover:border-white/20 text-zinc-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-zinc-400" />
                <span>{isUploadingAvatar ? tr("Uploading...", "Caricamento...") : tr("Upload photo", "Carica foto")}</span>
              </button>

              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => {
                    void removeLocalAvatar(currentUser.id || "user-1");
                    setAvatarUrl("");
                    updateCurrentUser({ avatarUrl: null });
                    addToast({
                      title: tr("Photo removed", "Foto rimossa"),
                      description: tr("Profile image has been removed.", "L'immagine del profilo è stata eliminata."),
                      type: "info",
                    });
                  }}
                  className="h-9 px-3 rounded-[8px] bg-transparent hover:bg-rose-950/40 border border-white/10 hover:border-rose-500/30 text-zinc-400 hover:text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{tr("Remove", "Rimuovi")}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-name" className="text-xs font-medium text-zinc-300">
                {tr("Full name", "Nome completo")}
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-username" className="text-xs font-medium text-zinc-300">
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs font-mono placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-title" className="text-xs font-medium text-zinc-300">
                {tr("Job title", "Titolo professionale")}
              </label>
              <input
                id="profile-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={tr("e.g. Product Designer, Full-Stack Engineer", "Es. Product Designer, Full-Stack Engineer")}
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-location" className="text-xs font-medium text-zinc-300">
                {tr("Location", "Località")}
              </label>
              <input
                id="profile-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={tr("e.g. Lecce, Italy", "Es. Lecce, Italy")}
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-email" className="text-xs font-medium text-zinc-300">
                Email
              </label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-avatar-url" className="text-xs font-medium text-zinc-300">
                {tr("Profile image URL (optional)", "URL immagine profilo (opzionale)")}
              </label>
              <input
                id="profile-avatar-url"
                type="text"
                value={avatarUrl.startsWith("data:") || avatarUrl.startsWith("local-avatar:") ? previewAvatarUrl : avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs font-mono placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label htmlFor="profile-bio" className="text-xs font-medium text-zinc-300">
                Bio
              </label>
              <textarea
                id="profile-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={tr("Short bio for your profile...", "Breve descrizione sul profilo...")}
                className="w-full px-3 py-2 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs placeholder:text-zinc-600 focus:outline-none transition-colors resize-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="h-9 px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? tr("Saving...", "Salvataggio...") : tr("Save profile", "Salva profilo")}
            </button>
          </div>
        </section>
      </form>

      {/* Real Password Change when signed into Cloud */}
      {hasCloudSession && (
        <section className="flex flex-col gap-4 pb-8 border-b border-white/10">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-zinc-400" />
            <h2 className="text-sm font-medium text-white">{tr("Update password", "Aggiorna password")}</h2>
          </div>

          <form onSubmit={handleUpdatePassword} className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-password" className="text-xs font-medium text-zinc-300">
                {tr("New password", "Nuova password")}
              </label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={tr("At least 8 characters", "Almeno 8 caratteri")}
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="confirm-password" className="text-xs font-medium text-zinc-300">
                {tr("Confirm password", "Conferma password")}
              </label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={tr("Repeat password", "Ripeti password")}
                className="h-9 w-full px-3 rounded-[8px] bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            {passwordError && (
              <p className="sm:col-span-2 text-xs text-rose-400">{passwordError}</p>
            )}

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isUpdatingPassword || !newPassword || !confirmPassword}
                className="h-9 px-4 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-40"
              >
                {isUpdatingPassword ? tr("Updating...", "Aggiornamento...") : tr("Update password", "Aggiorna password")}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Session Sign Out */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-medium text-white">{tr("Current session", "Sessione corrente")}</h2>
          <p className="text-xs text-zinc-400">
            {tr("End the session on this device and return to the sign-in screen.", "Termina la sessione su questo dispositivo e torna alla schermata di accesso.")}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            if (isDesktopApp()) {
              await useLinearStore.getState().disconnectCloudAccount();
              return;
            }
            await performClientSignOut("/login");
          }}
          className="h-9 px-4 rounded-[8px] bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 font-medium text-xs transition-colors cursor-pointer inline-flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{tr("Sign out session", "Disconnetti sessione")}</span>
        </button>
      </section>
    </div>
  );
}
