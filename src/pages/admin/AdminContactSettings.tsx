import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { saveContactSettings } from '../../firebase/services';
import { SiteContactSettings, SocialLinkItem } from '../../firebase/types';

export default function AdminContactSettings() {
  const { contactSettings } = useSiteSettings();
  const [form, setForm] = useState<SiteContactSettings>(contactSettings);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(contactSettings);
  }, [contactSettings]);

  const addCustomLink = () => {
    const newItem: SocialLinkItem = {
      id: `link-${Date.now()}`,
      label: 'Portfolio / Social',
      value: 'XYLOFY Studio',
      href: 'https://',
      enabled: true,
    };
    setForm((prev) => ({
      ...prev,
      socialLinks: [...(prev.socialLinks || []), newItem],
    }));
  };

  const updateCustomLink = (index: number, patch: Partial<SocialLinkItem>) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.map((item, i) =>
        i === index ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeCustomLink = (index: number) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice('');
    if (!form.email.trim()) {
      setError('Primary contact email is required.');
      return;
    }
    setSaving(true);
    try {
      await saveContactSettings(form);
      setSavedNotice('Contact channels & social links synced live to the public website.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update contact settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#E8EEE9]">
          Contact &amp; Social Channels
        </h2>
        <p className="text-xs text-[#89958E] mt-1">
          All updates saved here synchronize in real time across the public Contact section and Footer.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/85 p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div className="p-3 rounded-lg border border-red-400/40 bg-red-950/30 text-xs text-red-200">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="p-3 rounded-lg border border-[#00C878]/50 bg-[#061A13] text-xs text-[#E8EEE9] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#00C878] shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
              Primary Studio Email <span className="text-[#00C878]">*</span>
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
              WhatsApp Number
            </label>
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="+1 (555) 014-8920"
              className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
              Phone Number
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+1 (555) 014-8920"
              className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
              Office / Studio Address
            </label>
            <input
              type="text"
              value={form.officeAddress}
              onChange={(e) => setForm({ ...form, officeAddress: e.target.value })}
              placeholder="San Francisco · London · Remote Worldwide"
              className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8EEE9]/10 grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
              LinkedIn URL
            </label>
            <input
              type="url"
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              placeholder="https://www.linkedin.com/..."
              className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
              Instagram URL
            </label>
            <input
              type="url"
              value={form.instagramUrl}
              onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
              placeholder="https://www.instagram.com/..."
              className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
              Facebook URL
            </label>
            <input
              type="url"
              value={form.facebookUrl}
              onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
              placeholder="https://www.facebook.com/..."
              className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>
        </div>

        {/* Custom Social Links Manager */}
        <div className="pt-4 border-t border-[#E8EEE9]/10 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#E8EEE9]">
                Additional Custom Links
              </h3>
              <p className="text-xs text-[#89958E]">
                Add Behance, X, Dribbble, GitHub, or Calendly booking links.
              </p>
            </div>
            <button
              type="button"
              onClick={addCustomLink}
              className="px-3 py-2 rounded-md border border-[#00C878]/50 text-[#00C878] hover:bg-[#0B2D20]/60 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Social Link</span>
            </button>
          </div>

          <div className="space-y-3">
            {(form.socialLinks || []).map((link, idx) => (
              <div
                key={link.id}
                className="p-3.5 rounded-lg border border-[#E8EEE9]/12 bg-[#050706]/80 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <input
                  type="text"
                  value={link.label}
                  onChange={(e) => updateCustomLink(idx, { label: e.target.value })}
                  placeholder="Label (e.g. Behance)"
                  className="md:col-span-3 px-3 py-2 rounded bg-[#06120D] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9]"
                />
                <input
                  type="text"
                  value={link.value}
                  onChange={(e) => updateCustomLink(idx, { value: e.target.value })}
                  placeholder="Display Value"
                  className="md:col-span-3 px-3 py-2 rounded bg-[#06120D] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9]"
                />
                <input
                  type="url"
                  value={link.href}
                  onChange={(e) => updateCustomLink(idx, { href: e.target.value })}
                  placeholder="https://..."
                  className="md:col-span-4 px-3 py-2 rounded bg-[#06120D] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9]"
                />
                <div className="md:col-span-2 flex items-center justify-end gap-2">
                  <label className="text-xs text-[#89958E] inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={link.enabled}
                      onChange={(e) => updateCustomLink(idx, { enabled: e.target.checked })}
                      className="accent-[#00C878]"
                    />
                    <span>Show</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeCustomLink(idx)}
                    aria-label="Remove link"
                    className="p-1.5 rounded text-red-300 hover:bg-red-950/35 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8EEE9]/10 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] disabled:opacity-60 text-[#050706] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save &amp; Sync Public Contact Channels</span>
          </button>
        </div>
      </form>
    </div>
  );
}
