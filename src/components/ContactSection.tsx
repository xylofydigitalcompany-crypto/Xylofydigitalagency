import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { SERVICES } from '../data/services';
import { SITE_CONFIG } from '../data/siteConfig';
import Magnetic from './Magnetic';

interface ContactSectionProps {
  preselectedService: string | null;
  prefillNote: string | null;
}

export default function ContactSection({
  preselectedService,
  prefillNote,
}: ContactSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [service, setService] = useState(SERVICES[0].title);
  const [budget, setBudget] = useState('');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const renderedAtRef = useRef<number>(Date.now());
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');
  const [referenceId, setReferenceId] = useState('');

  useEffect(() => {
    if (preselectedService) {
      setService(preselectedService);
    }
  }, [preselectedService]);

  useEffect(() => {
    if (prefillNote) {
      setDescription((prev) =>
        prev.trim() ? prev : `Interested in a project inspired by ${prefillNote}. `
      );
    }
  }, [prefillNote]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedDesc = description.trim();

    if (trimmedName.length < 2) {
      setStatus('error');
      setFeedback('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatus('error');
      setFeedback('Please enter a valid email address.');
      return;
    }
    if (trimmedDesc.length < 15) {
      setStatus('error');
      setFeedback('Please provide at least 15 characters describing your project or challenge.');
      return;
    }

    setStatus('submitting');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          company: company.trim(),
          service,
          budget,
          description: trimmedDesc,
          website: honeypot,
          submittedAt: renderedAtRef.current,
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        message?: string;
        referenceId?: string;
        error?: string;
      };

      if (!response.ok || !data.success) {
        setStatus('error');
        setFeedback(data.error || 'Unable to submit your inquiry right now. Please try again.');
        return;
      }

      setStatus('success');
      setReferenceId(data.referenceId || '');
      setFeedback(
        data.message ||
          'Thank you. Your inquiry has been received by XYLOFY Digital Agency.'
      );
      setName('');
      setEmail('');
      setCompany('');
      setBudget('');
      setDescription('');
    } catch {
      setStatus('error');
      setFeedback('Network error while sending your brief. Please check your connection and retry.');
    }
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="relative py-24 sm:py-36 px-5 sm:px-8 border-t border-[#E8EEE9]/10 bg-[#061A13]/20"
    >
      <div className="max-w-[1400px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Column: Editorial Headline + Direct Channels */}
          <div className="lg:col-span-5 space-y-10">
            <div>
              <p className="text-xs font-mono-tabular tracking-[0.22em] text-[#00C878] mb-4">
                START A CONVERSATION
              </p>
              <h2
                id="contact-heading"
                className="font-display text-[clamp(2.1rem,4.2vw,3.8rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-[#E8EEE9]"
              >
                {SITE_CONFIG.contact.headline}
              </h2>
              <p className="mt-5 text-base sm:text-lg text-[#89958E] leading-relaxed">
                {SITE_CONFIG.contact.supporting}
              </p>
            </div>

            <div className="pt-8 border-t border-[#E8EEE9]/12 space-y-5">
              <p className="text-xs font-mono-tabular tracking-[0.18em] text-[#00C878]">
                DIRECT CHANNELS
              </p>
              <ul className="divide-y divide-[#E8EEE9]/10 border-y border-[#E8EEE9]/10">
                {SITE_CONFIG.contact.channels.map((ch) => (
                  <li key={ch.label}>
                    <a
                      href={ch.href}
                      target={ch.href.startsWith('http') ? '_blank' : undefined}
                      rel={ch.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="group py-3.5 flex items-center justify-between gap-4 text-sm hover:text-[#00C878] transition-colors"
                    >
                      <span className="text-[#89958E] group-hover:text-[#00C878] transition-colors">
                        {ch.label}
                      </span>
                      <span className="text-[#E8EEE9] font-medium inline-flex items-center gap-1.5">
                        <span>{ch.value}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#00C878]" aria-hidden="true" />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: Validated Backend Inquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-xl border border-[#E8EEE9]/14 bg-[#050706]/90 p-6 sm:p-10 space-y-6"
            >
              {/* Invisible honeypot spam trap */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="contact-website-trap">Leave this field empty</label>
                <input
                  id="contact-website-trap"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-medium text-[#E8EEE9] mb-2"
                  >
                    Your Name <span className="text-[#00C878]">*</span>
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full px-4 py-3 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/60 focus:outline-none focus:border-[#00C878] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-medium text-[#E8EEE9] mb-2"
                  >
                    Email Address <span className="text-[#00C878]">*</span>
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="w-full px-4 py-3 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/60 focus:outline-none focus:border-[#00C878] transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label
                    htmlFor="contact-company"
                    className="block text-xs font-medium text-[#E8EEE9] mb-2"
                  >
                    Company Name
                  </label>
                  <input
                    id="contact-company"
                    name="company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Organization or Venture"
                    className="w-full px-4 py-3 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/60 focus:outline-none focus:border-[#00C878] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-budget"
                    className="block text-xs font-medium text-[#E8EEE9] mb-2"
                  >
                    Project Budget (Optional)
                  </label>
                  <select
                    id="contact-budget"
                    name="budget"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full px-4 py-3 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878] transition-colors"
                  >
                    <option value="">Select estimated range</option>
                    {SITE_CONFIG.contact.budgetOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-service"
                  className="block text-xs font-medium text-[#E8EEE9] mb-2"
                >
                  Primary Service Discipline <span className="text-[#00C878]">*</span>
                </label>
                <select
                  id="contact-service"
                  name="service"
                  required
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="w-full px-4 py-3 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878] transition-colors"
                >
                  {SERVICES.map((svc) => (
                    <option key={svc.id} value={svc.title}>
                      {svc.index} — {svc.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-description"
                  className="block text-xs font-medium text-[#E8EEE9] mb-2"
                >
                  Project Description <span className="text-[#00C878]">*</span>
                </label>
                <textarea
                  id="contact-description"
                  name="description"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share your goals, timeline, or technical requirements..."
                  className="w-full px-4 py-3 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/60 focus:outline-none focus:border-[#00C878] transition-colors resize-y"
                />
              </div>

              {/* Validation Error / Success Feedback */}
              {status === 'error' && feedback && (
                <div
                  role="alert"
                  className="flex items-start gap-3 p-4 rounded-lg border border-red-400/40 bg-red-950/30 text-sm text-red-200"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{feedback}</span>
                </div>
              )}

              {status === 'success' && feedback && (
                <div
                  role="status"
                  className="flex items-start gap-3 p-4 rounded-lg border border-[#00C878]/50 bg-[#061A13]/85 text-sm text-[#E8EEE9]"
                >
                  <CheckCircle2 className="w-5 h-5 text-[#00C878] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-medium">{feedback}</p>
                    {referenceId && (
                      <p className="font-mono-tabular text-xs text-[#00C878] mt-1">
                        Reference: {referenceId}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <span className="text-xs text-[#89958E]">
                  Protected by server-side validation &amp; rate limiting.
                </span>

                <Magnetic strength={0.2} radius={65}>
                  <button
                    type="submit"
                    disabled={status === 'submitting'}
                    className="px-7 py-3.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] disabled:opacity-60 text-[#050706] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {status === 'submitting' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Sending Inquiry...</span>
                      </>
                    ) : (
                      <>
                        <span>Submit Inquiry</span>
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </Magnetic>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
