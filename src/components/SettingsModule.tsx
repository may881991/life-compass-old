import React, {useEffect, useState} from 'react';
import {Download, LogOut, Moon, Sun, Trash2, Upload} from 'lucide-react';
import type {UserAccount, UserWorkspace} from '../types/compass';
import {PWAInstallButton} from './PWAControls';

interface SettingsModuleProps {
  account: UserAccount;
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

const LANGUAGES = ['English', 'Myanmar (Burmese)', 'Spanish', 'French', 'German', 'Japanese', 'Vietnamese', 'Portuguese'];
const TIMEZONES = [
  'UTC',
  'Asia/Yangon',
  'America/Los_Angeles',
  'America/New_York',
  'America/Chicago',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Ho_Chi_Minh',
  'Australia/Sydney',
];

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  account,
  workspace,
  onUpdateWorkspace,
  onSignOut,
  onDeleteAccount,
}) => {
  const [displayName, setDisplayName] = useState(workspace.profile.displayName);
  const [language, setLanguage] = useState(workspace.profile.language);
  const [timezone, setTimezone] = useState(workspace.profile.timezone);
  const [savedNotice, setSavedNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    setDisplayName(workspace.profile.displayName);
    setLanguage(workspace.profile.language);
    setTimezone(workspace.profile.timezone);
  }, [workspace.userId, workspace.profile.displayName, workspace.profile.language, workspace.profile.timezone]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        displayName: displayName.trim() || prev.profile.displayName,
        language,
        timezone,
      },
    }));
    setSavedNotice('Profile settings updated.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 4 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        onUpdateWorkspace((prev) => ({
          ...prev,
          profile: {...prev.profile, photoUrl: compressed},
        }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-compass-backup-${workspace.profile.displayName
      .toLowerCase()
      .replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<UserWorkspace>;
        if (!parsed.profile || !Array.isArray(parsed.goals)) {
          throw new Error('Invalid LIFE COMPASS backup file.');
        }
        onUpdateWorkspace((prev) => ({
          ...prev,
          ...parsed,
          userId: prev.userId,
          authUid: prev.authUid,
        }));
        setSavedNotice('Workspace backup restored successfully.');
        setTimeout(() => setSavedNotice(''), 3000);
      } catch {
        setImportError('Could not read that JSON file. Please select a valid LIFE COMPASS backup.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Header */}
      <div className="pb-6 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
        <p className="text-xs font-semibold text-[#B87B3E] dark:text-[#D59E5E]">
          Life Compass · Powered by North Star IT Solution
        </p>
        <h1 className="mt-1 font-sans text-3xl sm:text-4xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
          Manage your profile, appearance, notifications, offline PWA installation, and private data controls.
        </p>
      </div>

      {savedNotice && (
        <div className="p-3.5 rounded-xl bg-[#95AD95]/20 border border-[#95AD95]/45 text-xs">
          {savedNotice}
        </div>
      )}

      {/* Profile Management */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 space-y-5"
      >
        <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Account & Profile</h2>

        <div className="flex flex-wrap items-center gap-4">
          {workspace.profile.photoUrl ? (
            <img
              src={workspace.profile.photoUrl}
              alt={workspace.profile.displayName}
              className="w-14 h-14 rounded-full object-cover border border-[#D59E5E]/40"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#213026] text-[#E6B87A] font-sans text-lg font-bold tracking-tight flex items-center justify-center">
              {workspace.profile.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="space-y-1">
            <p className="text-sm font-medium">{account.email}</p>
            <p className="text-[11px] font-mono text-[#1F241E]/55 dark:text-[#F2EDE4]/55 select-all">
              ID: {workspace.userId}
            </p>
            <div className="flex items-center gap-3 text-xs">
              <label className="text-[#B87B3E] dark:text-[#D59E5E] font-medium hover:underline cursor-pointer">
                Upload Profile Photo
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
              {workspace.profile.photoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWorkspace((prev) => ({
                      ...prev,
                      profile: {...prev.profile, photoUrl: ''},
                    }))
                  }
                  className="text-[#1F241E]/55 dark:text-[#F2EDE4]/55 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Timezone</label>
            <select
              value={TIMEZONES.includes(timezone) ? timezone : 'UTC'}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
            >
              {!TIMEZONES.includes(timezone) && <option value={timezone}>{timezone}</option>}
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Appearance & Privacy & Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 space-y-5">
          <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Appearance & Workspace</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Theme</p>
              <p className="text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
                Warm Linen Light or Smoked Espresso Dark
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateWorkspace((prev) => ({
                  ...prev,
                  profile: {
                    ...prev.profile,
                    theme: prev.profile.theme === 'dark' ? 'light' : 'dark',
                  },
                }))
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 cursor-pointer"
            >
              {workspace.profile.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#D59E5E]" /> Switch to Light
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" /> Switch to Dark
                </>
              )}
            </button>
          </div>

          <label className="flex items-center justify-between gap-3 pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Show Astrology on Dashboard</p>
              <p className="text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
                Hide anytime for a pure planning workspace
              </p>
            </div>
            <input
              type="checkbox"
              checked={workspace.profile.privacy.showAstrologyOnDashboard}
              onChange={(e) =>
                onUpdateWorkspace((prev) => ({
                  ...prev,
                  profile: {
                    ...prev.profile,
                    privacy: {
                      ...prev.profile.privacy,
                      showAstrologyOnDashboard: e.target.checked,
                    },
                  },
                }))
              }
            />
          </label>

          <div className="pt-3 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Installable App (PWA)</p>
              <p className="text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
                Run standalone with offline access
              </p>
            </div>
            <PWAInstallButton variant="subtle" showFallbackHint />
          </div>
        </div>

        <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 space-y-4">
          <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Notification Preferences</h2>
          {(
            [
              ['dailyReminder', 'Daily Priority Morning Check-In'],
              ['habitReminders', 'Habit Routine Reminders'],
              ['moonPhaseAlerts', 'New & Full Moon Calendar Markers'],
              ['goalDeadlines', 'Upcoming Goal Deadline Alerts'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between gap-3 py-1.5 text-sm cursor-pointer"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={workspace.profile.notifications[key]}
                onChange={(e) =>
                  onUpdateWorkspace((prev) => ({
                    ...prev,
                    profile: {
                      ...prev.profile,
                      notifications: {
                        ...prev.profile.notifications,
                        [key]: e.target.checked,
                      },
                    },
                  }))
                }
              />
            </label>
          ))}
          <div className="pt-2 flex items-center justify-between text-xs">
            <span className="text-[#1F241E]/65 dark:text-[#F2EDE4]/65">Preferred Daily Time</span>
            <input
              type="time"
              value={workspace.profile.notifications.dailyReminderTime}
              onChange={(e) =>
                onUpdateWorkspace((prev) => ({
                  ...prev,
                  profile: {
                    ...prev.profile,
                    notifications: {
                      ...prev.profile.notifications,
                      dailyReminderTime: e.target.value,
                    },
                  },
                }))
              }
              className="px-2.5 py-1 rounded-lg bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 font-mono"
            />
          </div>
        </div>
      </div>

      {/* Backup & Account Ownership */}
      <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 space-y-5">
        <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Data Portability & Account</h2>

        {importError && (
          <p className="text-xs text-red-700 dark:text-red-300">{importError}</p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/20 dark:border-[#F2EDE4]/20 hover:bg-[#1F241E]/5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Workspace JSON
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/20 dark:border-[#F2EDE4]/20 hover:bg-[#1F241E]/5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Restore Backup JSON
            <input type="file" accept="application/json" onChange={handleImportJSON} className="hidden" />
          </label>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[#1F241E]/20 dark:border-[#F2EDE4]/20 hover:bg-[#1F241E]/5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        <div className="pt-5 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Account & Private Workspace
            </button>
          ) : (
            <div className="p-4 rounded-xl bg-red-900/10 border border-red-900/25 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-red-900 dark:text-red-200">
                Permanently remove this account and all associated goals, journals, and birth settings?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#1F241E]/20 dark:border-[#F2EDE4]/20 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onDeleteAccount}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-red-700 text-white hover:bg-red-800 cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
