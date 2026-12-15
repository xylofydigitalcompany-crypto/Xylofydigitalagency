import { ChangeEvent, FormEvent, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteProject,
  importStarterShowcaseTemplates,
  isValidSafeUrl,
  reorderProjects,
  saveProject,
  updateProjectStatus,
  uploadProjectMedia,
} from '../../firebase/services';
import { ProjectRecord } from '../../firebase/types';

interface AdminProjectsProps {
  projects: ProjectRecord[];
}

interface ProjectFormState {
  id: string;
  name: string;
  category: string;
  description: string;
  websiteUrl: string;
  coverImage: string;
  screenshots: string[];
  videoPreviewUrl: string;
  technologiesText: string;
  architectureNotes: string;
  featured: boolean;
  status: 'published' | 'draft';
  displayOrder: number;
  createdAt?: string;
}

const EMPTY_FORM: ProjectFormState = {
  id: '',
  name: '',
  category: 'Custom Software · UI/UX Design',
  description: '',
  websiteUrl: '',
  coverImage: '',
  screenshots: [],
  videoPreviewUrl: '',
  technologiesText: 'React, TypeScript, Three.js, Tailwind CSS',
  architectureNotes: '',
  featured: true,
  status: 'published',
  displayOrder: 0,
};

export default function AdminProjects({ projects }: AdminProjectsProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ProjectFormState>(EMPTY_FORM);
  const [newScreenshotUrl, setNewScreenshotUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreateModal = () => {
    setForm({
      ...EMPTY_FORM,
      id: `proj-${Date.now()}`,
      displayOrder: 0,
    });
    setNewScreenshotUrl('');
    setFormError('');
    setUploadProgress(null);
    setModalOpen(true);
  };

  const openEditModal = (proj: ProjectRecord) => {
    setForm({
      id: proj.id,
      name: proj.name,
      category: proj.category,
      description: proj.description,
      websiteUrl: proj.websiteUrl || '',
      coverImage: proj.coverImage || '',
      screenshots: proj.screenshots || [],
      videoPreviewUrl: proj.videoPreviewUrl || '',
      technologiesText: (proj.technologies || []).join(', '),
      architectureNotes: proj.architectureNotes || '',
      featured: Boolean(proj.featured),
      status: proj.status,
      displayOrder: proj.displayOrder ?? 0,
      createdAt: proj.createdAt,
    });
    setNewScreenshotUrl('');
    setFormError('');
    setUploadProgress(null);
    setModalOpen(true);
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      setUploadProgress(0);
      const url = await uploadProjectMedia(form.id || `proj-${Date.now()}`, file, setUploadProgress);
      setForm((prev) => ({
        ...prev,
        coverImage: url,
        screenshots: prev.screenshots.includes(url) ? prev.screenshots : [url, ...prev.screenshots],
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      if (msg.includes('storage/unauthorized') || msg.includes('permission')) {
        setFormError(
          'Firebase Storage upload permission denied. Publish storage.rules in Firebase Console or paste a direct image URL below.'
        );
      } else {
        setFormError(msg);
      }
    } finally {
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleScreenshotUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      setUploadProgress(0);
      const url = await uploadProjectMedia(form.id || `proj-${Date.now()}`, file, setUploadProgress);
      setForm((prev) => ({
        ...prev,
        screenshots: [...prev.screenshots, url],
        coverImage: prev.coverImage || url,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      if (msg.includes('storage/unauthorized') || msg.includes('permission')) {
        setFormError(
          'Firebase Storage upload permission denied. Publish storage.rules in Firebase Console or paste a direct image URL.'
        );
      } else {
        setFormError(msg);
      }
    } finally {
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const normalizeExternalUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return trimmed;
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (form.name.trim().length < 2) {
      setFormError('Project title must be at least 2 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setFormError('Project description must be at least 10 characters.');
      return;
    }

    const normalizedWebsiteUrl = normalizeExternalUrl(form.websiteUrl);
    if (normalizedWebsiteUrl && !isValidSafeUrl(normalizedWebsiteUrl)) {
      setFormError('Website URL must be a valid link starting with https:// or http://');
      return;
    }

    const normalizedCover = normalizeExternalUrl(form.coverImage);
    const normalizedVideo = normalizeExternalUrl(form.videoPreviewUrl);

    setSaving(true);
    try {
      const technologies = form.technologiesText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const finalScreenshots = form.screenshots.length
        ? form.screenshots.map(normalizeExternalUrl).filter(Boolean)
        : normalizedCover
          ? [normalizedCover]
          : [];

      await saveProject({
        id: form.id,
        name: form.name,
        category: form.category,
        description: form.description,
        websiteUrl: normalizedWebsiteUrl,
        coverImage: normalizedCover || finalScreenshots[0] || '',
        screenshots: finalScreenshots,
        videoPreviewUrl: normalizedVideo,
        technologies,
        architectureNotes: form.architectureNotes,
        featured: form.featured,
        status: form.status,
        displayOrder: form.displayOrder,
        createdAt: form.createdAt,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= projects.length) return;
    const ordered = [...projects];
    const [moved] = ordered.splice(index, 1);
    ordered.splice(target, 0, moved);
    await reorderProjects(ordered.map((p) => p.id));
  };

  const handleImportTemplates = async () => {
    setImporting(true);
    try {
      await importStarterShowcaseTemplates();
    } finally {
      setImporting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProject(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#E8EEE9]">
            Portfolio Projects CMS
          </h2>
          <p className="text-xs text-[#89958E] mt-1">
            Changes sync immediately to the live 3D Spatial Portfolio Gallery on the public homepage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {projects.length === 0 && (
            <button
              type="button"
              disabled={importing}
              onClick={handleImportTemplates}
              className="px-4 py-2.5 rounded-md border border-[#00C878]/50 text-[#00C878] hover:bg-[#0B2D20]/60 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Import Starter Showcase Templates</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Project</span>
          </button>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E8EEE9]/20 bg-[#06120D]/60 p-12 text-center space-y-4">
          <p className="font-display text-xl text-[#E8EEE9]">No Firestore Projects Yet</p>
          <p className="text-sm text-[#89958E] max-w-lg mx-auto">
            Add your first live client project with cover media, screenshots, and live website URL, or import the curated XYLOFY starter templates to edit them directly.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E8EEE9]/10 rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 overflow-hidden">
          {projects.map((proj, idx) => (
            <div
              key={proj.id}
              className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#0B2D20]/25 transition-colors"
            >
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label="Move project up"
                    className="p-1 rounded border border-[#E8EEE9]/12 text-[#89958E] hover:text-[#00C878] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === projects.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label="Move project down"
                    className="p-1 rounded border border-[#E8EEE9]/12 text-[#89958E] hover:text-[#00C878] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>

                <img
                  src={proj.coverImage || '/src/assets/images/portfolio_fintech_platform_1797281212563.jpg'}
                  alt={proj.name}
                  referrerPolicy="no-referrer"
                  className="w-24 h-14 rounded object-cover border border-[#E8EEE9]/15 shrink-0"
                />

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#89958E]">
                    <span className="font-mono-tabular text-[#00C878]">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>·</span>
                    <span>{proj.category}</span>
                    {proj.featured && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[#00C878]">
                          <Star className="w-3 h-3 fill-current" />
                          <span>Featured</span>
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#E8EEE9] truncate mt-0.5">
                    {proj.name}
                  </h3>
                  <p className="text-xs text-[#89958E] truncate max-w-xl">
                    {proj.technologies.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {proj.websiteUrl && isValidSafeUrl(proj.websiteUrl) && (
                  <a
                    href={proj.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-md border border-[#E8EEE9]/14 text-xs text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Live</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() =>
                    updateProjectStatus(
                      proj.id,
                      proj.status === 'published' ? 'draft' : 'published'
                    )
                  }
                  className={`px-3 py-1.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    proj.status === 'published'
                      ? 'border-[#00C878]/50 text-[#00C878] bg-[#061A13]'
                      : 'border-[#E8EEE9]/15 text-[#89958E] hover:text-[#E8EEE9]'
                  }`}
                >
                  {proj.status === 'published' ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Published</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Draft</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(proj)}
                  className="px-3 py-1.5 rounded-md border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(proj)}
                  aria-label={`Delete ${proj.name}`}
                  className="p-2 rounded-md border border-red-400/25 text-red-300 hover:bg-red-950/35 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Project Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050706]/88"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#00C878]/35 bg-[#06120D] p-6 sm:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E8EEE9]/10 pb-4">
              <h3 className="font-display text-xl font-semibold text-[#E8EEE9]">
                {form.createdAt ? 'Edit Portfolio Project' : 'Add New Portfolio Project'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-md border border-[#E8EEE9]/15 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg border border-red-400/40 bg-red-950/30 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                    Project Name <span className="text-[#00C878]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Institutional Treasury Platform"
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                    Category / Discipline <span className="text-[#00C878]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Custom Software · UI/UX Design"
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                  Project Description <span className="text-[#00C878]">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the design challenge, architecture, and business outcome..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                    Live Website URL (https://...)
                  </label>
                  <input
                    type="text"
                    value={form.websiteUrl}
                    onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                    placeholder="https://example.com"
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                    Preview Video URL (Optional MP4/WebM)
                  </label>
                  <input
                    type="text"
                    value={form.videoPreviewUrl}
                    onChange={(e) => setForm({ ...form, videoPreviewUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  />
                </div>
              </div>

              {/* Cover Image Upload or URL */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#E8EEE9]">
                  Cover Image (URL or Firebase Storage Upload)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={form.coverImage}
                    onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                    placeholder="https://... or upload image file"
                    className="flex-1 px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  />
                  <label className="px-4 py-2.5 rounded-md border border-[#00C878]/50 text-[#00C878] hover:bg-[#0B2D20]/60 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Cover</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={handleCoverUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                {uploadProgress !== null && (
                  <div className="text-xs font-mono-tabular text-[#00C878]">
                    Uploading media... {uploadProgress}%
                  </div>
                )}
                {form.coverImage && (
                  <div className="mt-2 flex items-center gap-3 rounded-lg border border-[#E8EEE9]/12 bg-[#050706]/80 p-2.5">
                    <img
                      src={form.coverImage}
                      alt="Cover preview"
                      referrerPolicy="no-referrer"
                      className="w-28 aspect-video rounded object-cover border border-[#E8EEE9]/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#E8EEE9]">3D Monolith Cover Preview</p>
                      <p className="text-[11px] text-[#89958E] truncate">
                        This image will display directly on the 3D portfolio panel.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Screenshots Gallery Management */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#E8EEE9]">
                    Screenshots ({form.screenshots.length})
                  </label>
                  <label className="text-xs text-[#00C878] hover:text-[#E8EEE9] inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Screenshot</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={handleScreenshotUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newScreenshotUrl}
                    onChange={(e) => setNewScreenshotUrl(e.target.value)}
                    placeholder="Paste screenshot URL and click Add"
                    className="flex-1 px-3.5 py-2 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newScreenshotUrl.trim();
                      if (!trimmed) return;
                      setForm((prev) => ({
                        ...prev,
                        screenshots: [...prev.screenshots, trimmed],
                      }));
                      setNewScreenshotUrl('');
                    }}
                    className="px-3 py-2 rounded-md border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] hover:border-[#00C878] cursor-pointer"
                  >
                    Add Frame
                  </button>
                </div>

                {form.screenshots.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {form.screenshots.map((shot, sIdx) => (
                      <div
                        key={`${shot}-${sIdx}`}
                        className="relative group w-24 aspect-video rounded overflow-hidden border border-[#E8EEE9]/15"
                      >
                        <img
                          src={shot}
                          alt={`Frame ${sIdx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              screenshots: prev.screenshots.filter((_, i) => i !== sIdx),
                            }))
                          }
                          aria-label="Remove screenshot"
                          className="absolute top-1 right-1 p-0.5 rounded bg-[#050706]/85 text-red-300 opacity-0 group-hover:opacity-100 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                  Technologies Used (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.technologiesText}
                  onChange={(e) => setForm({ ...form, technologiesText: e.target.value })}
                  placeholder="React, TypeScript, Three.js, Node.js"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                    Visibility
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as 'published' | 'draft' })
                    }
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  >
                    <option value="published">Published (Live)</option>
                    <option value="draft">Draft (Hidden)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.displayOrder}
                    onChange={(e) =>
                      setForm({ ...form, displayOrder: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  />
                </div>

                <label className="flex items-center gap-2.5 pt-6 text-sm text-[#E8EEE9] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="accent-[#00C878] w-4 h-4"
                  />
                  <span>Featured Project</span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#E8EEE9]/10 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-md border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] hover:border-[#00C878] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] disabled:opacity-60 text-[#050706] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Project</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050706]/88"
        >
          <div className="w-full max-w-md rounded-xl border border-red-400/35 bg-[#06120D] p-6 space-y-5">
            <h3 className="font-display text-lg font-semibold text-[#E8EEE9]">
              Delete &ldquo;{deleteTarget.name}&rdquo;?
            </h3>
            <p className="text-xs text-[#89958E] leading-relaxed">
              This will permanently remove the project from Firestore and from the public 3D spatial showcase. Consider setting it to Draft instead if you want to keep its record.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-md border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-md bg-red-500 hover:bg-red-400 text-[#050706] text-xs font-semibold cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
