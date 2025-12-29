'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSupabaseUser } from '@/app/hooks/useSupabaseUser';
import { useRouter } from 'next/navigation';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

interface Settings {
  emailNotifications: boolean;
  pushNotifications: boolean;
  smartNudges: boolean;
  darkMode: boolean;
  autoSync: boolean;
  offlineMode: boolean;
  soundEnabled: boolean;
  vibrationsEnabled: boolean;
  timezone: string;
  language: string;
  habitReminders: string;
  privacyLevel: string;
  dataBackup: string;
  fontSizeNotesPreview: 'small' | 'medium' | 'large' | string;
  colorTheme: string;
  collaborationMode: boolean;
  shareableLinks: boolean;
  versionHistory: boolean;
  labelSuggestions: boolean;
}

interface UserSettingsRow {
  user_id: string;
  settings: Partial<Settings>;
  updated_at?: string;
}

const DEFAULT_SETTINGS: Settings = {
  emailNotifications: true,
  pushNotifications: true,
  smartNudges: true,
  darkMode: true,
  autoSync: true,
  offlineMode: false,
  soundEnabled: true,
  vibrationsEnabled: false,
  timezone: 'UTC',
  language: 'English',
  habitReminders: 'daily',
  privacyLevel: 'private',
  dataBackup: 'weekly',
  fontSizeNotesPreview: 'medium',
  colorTheme: 'slate',
  collaborationMode: false,
  shareableLinks: false,
  versionHistory: true,
  labelSuggestions: true,
};

export default function SettingsPage(): React.ReactElement | null {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();

  // Memoize supabase client and cast to satisfy generic requirements
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    if (!url || !key) return null;
    return createClient(url, key) as SupabaseClient<any, any>;
  }, []);

  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Load settings
  useEffect(() => {
    if (!user || !supabase) {
      if (!user && !userLoading) {
        router.push('/login');
      }
      return;
    }

    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const { data, error: fetchError } = await supabase
          .from<UserSettingsRow>('user_settings')
          .select('settings')
          .eq('user_id', user.id)
          .single();

        // Handle "no rows" gracefully
        if (fetchError && !/no rows|No rows found/i.test(fetchError.message || '')) {
          throw fetchError;
        }

        if (data && mounted && data.settings) {
          setSettings(prev => ({ ...prev, ...data.settings }));
        }
      } catch (err) {
        console.error('Error loading settings:', err);
        if (mounted) setError('Failed to load settings');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [user, supabase, userLoading, router]);

  // Apply dark mode class
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (settings.darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [settings.darkMode]);

  // Apply font size
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sizeMap: Record<string, string> = { small: '14px', medium: '16px', large: '18px' };
    document.documentElement.style.fontSize =
      sizeMap[settings.fontSizeNotesPreview as keyof typeof sizeMap] || '16px';
  }, [settings.fontSizeNotesPreview]);

  // Safe browser API checks
  const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const hasAudioContext = typeof window !== 'undefined' && (window.AudioContext || (window as any).webkitAudioContext);

  const playNotificationSound = useCallback(
    (enabled: boolean) => {
      if (!enabled || !hasAudioContext) return;
      try {
        const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
        const audioContext = new AudioCtx();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.1);

        setTimeout(() => {
          try {
            audioContext.close?.();
          } catch {
            /* ignore */
          }
        }, 500);
      } catch (e) {
        console.warn('Audio play failed', e);
      }
    },
    [hasAudioContext]
  );

  const triggerVibration = useCallback((enabled: boolean) => {
    if (!enabled || !canVibrate) return;
    try {
      navigator.vibrate?.(50);
    } catch {
      /* ignore */
    }
  }, [canVibrate]);

  // Toggle only boolean keys
  const handleToggle = useCallback(
    (key: keyof Settings) => {
      setSettings(prev => {
        const current = prev[key];
        if (typeof current !== 'boolean') return prev; // protect string keys
        const updated = { ...prev, [key]: !current } as Settings;

        // feedback: use updated values
        if (key === 'soundEnabled') {
          if (!current) playNotificationSound(true); // if enabling sound, play once
        } else {
          playNotificationSound(!!updated.soundEnabled);
          triggerVibration(!!updated.vibrationsEnabled);
        }

        setSaved(false);
        return updated;
      });
    },
    [playNotificationSound, triggerVibration]
  );

  // Generic field change
  const handleChange = useCallback((key: keyof Settings, value: string) => {
    setSettings(prev => {
      const updated = { ...prev, [key]: value } as Settings;
      setSaved(false);
      return updated;
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (!supabase || !user) {
      setError('Unable to save settings (no supabase or user).');
      return;
    }
    setError('');
    setSuccessMessage('');
    try {
      const payload: UserSettingsRow = {
        user_id: user.id,
        settings,
        updated_at: new Date().toISOString(),
      };

      const { error: upsertError } = await supabase.from('user_settings').upsert(payload, {
        onConflict: 'user_id',
      });

      if (upsertError) throw upsertError;

      setSaved(true);
      setSuccessMessage('✓ Settings saved successfully');

      playNotificationSound(!!settings.soundEnabled);
      triggerVibration(!!settings.vibrationsEnabled);

      setTimeout(() => {
        setSaved(false);
        setSuccessMessage('');
      }, 2000);
    } catch (err) {
      console.error('Error saving settings:', err);
      setError('Failed to save settings');
    }
  }, [supabase, user, settings, playNotificationSound, triggerVibration]);

  const handleExportSettings = useCallback(() => {
    try {
      const dataStr = JSON.stringify(settings, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `habitflow-settings-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed', e);
      setError('Failed to export settings');
    }
  }, [settings]);

  const handleResetSettings = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (confirm('Are you sure you want to reset all settings to default?')) {
      setSettings(DEFAULT_SETTINGS);
      setSuccessMessage('✓ Settings reset to default');
      setTimeout(() => setSuccessMessage(''), 2000);
    }
  }, []);

  const ToggleSwitch: React.FC<{ enabled: boolean; onChange: () => void }> = ({ enabled, onChange }) => (
    <button
      type="button"
      onClick={onChange}
      aria-pressed={enabled}
      className={`relative w-14 h-7 rounded-full transition-all duration-300 flex items-center focus:outline-none ${
        enabled ? 'bg-green-600 shadow-lg shadow-green-500/50' : 'bg-slate-600'
      }`}
    >
      <div
        className={`absolute w-6 h-6 bg-white rounded-full shadow-md transition-transform duration-300 transform ${
          enabled ? 'translate-x-7' : 'translate-x-0.5'
        }`}
      />
    </button>
  );

  if (userLoading || loading) {
    return <div className="flex items-center justify-center h-screen">Loading…</div>;
  }

  if (!user) return null;

  return (
    <main
      className={`min-h-screen max-w-5xl mx-auto space-y-8 p-6 ${
        settings.darkMode ? 'bg-slate-950 text-white' : 'bg-white text-slate-900'
      }`}
    >
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold">Settings</h1>
        <div className="flex items-center gap-3">
          {saved && <span className="text-green-500 text-sm font-semibold animate-bounce">{successMessage}</span>}
          {error && <span className="text-red-500 text-sm font-semibold">{error}</span>}
        </div>
      </div>

      {/* Profile Section */}
      <section className={`border ${settings.darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-100/50'} rounded-lg p-6 space-y-4`}>
        <h2 className="text-xl font-semibold">Profile</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm">Email</label>
            <p className={settings.darkMode ? 'text-slate-400' : 'text-slate-600'}>{user.email}</p>
          </div>
          <div className="space-y-2">
            <label htmlFor="timezone" className="text-sm">Timezone</label>
            <select
              id="timezone"
              value={settings.timezone}
              onChange={(e) => handleChange('timezone', e.target.value)}
              className={`w-full border rounded px-3 py-2 focus:border-blue-500 focus:outline-none ${
                settings.darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value="UTC">UTC</option>
              <option value="EST">EST</option>
              <option value="CST">CST</option>
              <option value="MST">MST</option>
              <option value="PST">PST</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="language" className="text-sm">Language</label>
            <select
              id="language"
              value={settings.language}
              onChange={(e) => handleChange('language', e.target.value)}
              className={`w-full border rounded px-3 py-2 focus:border-blue-500 focus:outline-none ${
                settings.darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value="English">English</option>
              <option value="Spanish">Spanish</option>
              <option value="French">French</option>
              <option value="German">German</option>
              <option value="Chinese">Chinese</option>
              <option value="Japanese">Japanese</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="colorTheme" className="text-sm">Color Theme</label>
            <select
              id="colorTheme"
              value={settings.colorTheme}
              onChange={(e) => handleChange('colorTheme', e.target.value)}
              className={`w-full border rounded px-3 py-2 focus:border-blue-500 focus:outline-none ${
                settings.darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value="slate">Slate</option>
              <option value="blue">Blue</option>
              <option value="purple">Purple</option>
              <option value="green">Green</option>
            </select>
          </div>
        </div>
      </section>

      {/* Notifications Section */}
      <section className={`border ${settings.darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-100/50'} rounded-lg p-6 space-y-4`}>
        <h2 className="text-xl font-semibold">Notifications</h2>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Email Notifications</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Receive habit updates via email</p>
            </div>
            <ToggleSwitch enabled={settings.emailNotifications} onChange={() => handleToggle('emailNotifications')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Push Notifications</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Get real-time reminders</p>
            </div>
            <ToggleSwitch enabled={settings.pushNotifications} onChange={() => handleToggle('pushNotifications')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Sound Enabled</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Play sound for notifications</p>
            </div>
            <ToggleSwitch enabled={settings.soundEnabled} onChange={() => handleToggle('soundEnabled')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Vibrations</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Haptic feedback for actions</p>
            </div>
            <ToggleSwitch enabled={settings.vibrationsEnabled} onChange={() => handleToggle('vibrationsEnabled')} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4">
          <div className="space-y-2">
            <label htmlFor="habitReminders" className="text-sm">Habit Reminders</label>
            <select
              id="habitReminders"
              value={settings.habitReminders}
              onChange={(e) => handleChange('habitReminders', e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm focus:border-blue-500 focus:outline-none ${settings.darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
            >
              <option value="never">Never</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="hourly">Hourly</option>
            </select>
          </div>
        </div>
      </section>

      {/* Preferences Section */}
      <section className={`border ${settings.darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-100/50'} rounded-lg p-6 space-y-4`}>
        <h2 className="text-xl font-semibold">Preferences</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Smart Nudges</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>AI-powered habit suggestions</p>
            </div>
            <ToggleSwitch enabled={settings.smartNudges} onChange={() => handleToggle('smartNudges')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Dark Mode</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Easy on the eyes</p>
            </div>
            <ToggleSwitch enabled={settings.darkMode} onChange={() => handleToggle('darkMode')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Label Suggestions</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Suggest labels for habits</p>
            </div>
            <ToggleSwitch enabled={settings.labelSuggestions} onChange={() => handleToggle('labelSuggestions')} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4">
          <div className="space-y-2">
            <label htmlFor="fontSize" className="text-sm">Font Size</label>
            <select
              id="fontSize"
              value={settings.fontSizeNotesPreview}
              onChange={(e) => handleChange('fontSizeNotesPreview', e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm focus:border-blue-500 focus:outline-none ${settings.darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
          </div>
        </div>
      </section>

      {/* Sync & Storage Section */}
      <section className={`border ${settings.darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-100/50'} rounded-lg p-6 space-y-4`}>
        <h2 className="text-xl font-semibold">Sync & Storage</h2>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Auto Sync</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Automatically sync across devices</p>
            </div>
            <ToggleSwitch enabled={settings.autoSync} onChange={() => handleToggle('autoSync')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Offline Mode</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Work without internet connection</p>
            </div>
            <ToggleSwitch enabled={settings.offlineMode} onChange={() => handleToggle('offlineMode')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Version History</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Keep track of changes</p>
            </div>
            <ToggleSwitch enabled={settings.versionHistory} onChange={() => handleToggle('versionHistory')} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4">
          <div className="space-y-2">
            <label htmlFor="backup" className="text-sm">Data Backup</label>
            <select
              id="backup"
              value={settings.dataBackup}
              onChange={(e) => handleChange('dataBackup', e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm focus:border-blue-500 focus:outline-none ${settings.darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
            >
              <option value="never">Never</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        </div>
      </section>

      {/* Collaboration Section */}
      <section className={`border ${settings.darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-100/50'} rounded-lg p-6 space-y-4`}>
        <h2 className="text-xl font-semibold">Collaboration</h2>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Collaboration Mode</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Share habits with friends</p>
            </div>
            <ToggleSwitch enabled={settings.collaborationMode} onChange={() => handleToggle('collaborationMode')} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm">Shareable Links</label>
              <p className={`text-xs ${settings.darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Create public habit links</p>
            </div>
            <ToggleSwitch enabled={settings.shareableLinks} onChange={() => handleToggle('shareableLinks')} />
          </div>
        </div>
      </section>

      {/* Privacy Section */}
      <section className={`border ${settings.darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-100/50'} rounded-lg p-6 space-y-4`}>
        <h2 className="text-xl font-semibold">Privacy</h2>
        <div className="space-y-2">
          <label htmlFor="privacy" className="text-sm">Profile Visibility</label>
          <select
            id="privacy"
            value={settings.privacyLevel}
            onChange={(e) => handleChange('privacyLevel', e.target.value)}
            className={`w-full border rounded px-3 py-2 focus:border-blue-500 focus:outline-none ${settings.darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
          >
            <option value="private">Private</option>
            <option value="friends">Friends Only</option>
            <option value="public">Public</option>
          </select>
        </div>
      </section>

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-4">
        <button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition-all duration-200 transform hover:scale-105">
          Save Changes
        </button>
        <button onClick={handleExportSettings} className="bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-lg transition-all duration-200 transform hover:scale-105">
          Export Settings
        </button>
        <button onClick={handleResetSettings} className="bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-lg transition-all duration-200 transform hover:scale-105">
          Reset to Default
        </button>
      </div>
    </main>
  );
}
