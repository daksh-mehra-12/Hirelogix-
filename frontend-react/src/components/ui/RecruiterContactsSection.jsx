import React, { useState, useEffect } from 'react';
import {
  Users,
  UserCheck,
  Mail,
  Phone,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Building2,
  MapPin
} from 'lucide-react';
import { discoverRecruiterContacts } from '../../services/api';
import { playClickSound } from '../../services/sound';

function LinkedInIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.25c-.9 0-1.63.73-1.63 1.63 0 .9.73 1.63 1.63 1.63.9 0 1.63-.73 1.63-1.63 0-.9-.73-1.63-1.63-1.63Z" />
    </svg>
  );
}


export default function RecruiterContactsSection({
  company = '',
  jobTitle = 'Software Engineer',
  jobDescription = '',
  location = 'India',
  onOpenOutreach, // callback (recruiter, initialPlatform)
  autoDiscover = true,
  className = ''
}) {
  const [contacts, setContacts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);

  const fetchRecruiters = async (forceRefresh = false) => {
    if (!company || !company.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
      const data = await discoverRecruiterContacts(
        company.trim(),
        jobTitle,
        jobDescription,
        location,
        forceRefresh
      );
      setContacts(data.contacts || []);
      setHasSearched(true);
    } catch (err) {
      setError(err.message || 'Unable to load recruiter contacts at this time.');
      setHasSearched(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (autoDiscover && company) {
      fetchRecruiters(false);
    }
  }, [company, jobTitle]);

  const handleManualSearch = (e) => {
    if (e) e.stopPropagation();
    playClickSound();
    fetchRecruiters(true);
  };

  const getSafeLinkedInUrl = (recruiter, companyName) => {
    const raw = recruiter?.linkedin_url || recruiter?.source_url || '';
    if (raw && (raw.startsWith('http://') || raw.startsWith('https://'))) {
      return raw;
    }
    if (raw && raw.includes('linkedin.com/')) {
      return `https://${raw.replace(/^\/+/, '')}`;
    }
    const query = `${recruiter?.name || 'Recruiter'} ${recruiter?.company || companyName || ''} recruiter`;
    return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query.trim())}`;
  };

  const handleLinkedInClick = (e, recruiter, companyName) => {
    e.stopPropagation();
    playClickSound();
    const url = typeof recruiter === 'string' ? recruiter : getSafeLinkedInUrl(recruiter, companyName);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOutreachClick = (e, recruiter, platform) => {
    e.stopPropagation();
    playClickSound();
    if (onOpenOutreach) {
      onOpenOutreach(recruiter, platform);
    }
  };

  return (
    <div className={`space-y-4 pt-6 border-t border-brand-border ${className}`}>
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-charcoal-850 border border-coral-accent/30 flex items-center justify-center text-coral-accent">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-base text-brand-primary flex items-center gap-1.5">
                <span>HR / RECRUITER CONTACTS</span>
              </h3>
              {contacts.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-coral-accent/15 border border-coral-accent/30 text-[10px] font-mono font-bold text-coral-accent">
                  {contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'} found
                </span>
              )}
            </div>
            <p className="text-xs text-brand-secondary">
              Public professional contacts associated with {company || 'this organization'}
            </p>
          </div>
        </div>

        {/* Discovery Action Button */}
        <div>
          <button
            type="button"
            onClick={handleManualSearch}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
            title="Re-query public directories for latest contacts"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-coral-accent ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Searching...' : (hasSearched ? 'Search Again' : 'Find HR / Recruiter')}</span>
          </button>
        </div>
      </div>

      {/* Compliance / Source Trust Note */}
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-charcoal-900/60 border border-brand-border text-[11px] text-brand-muted font-mono">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>Strict Public Professional Profiles only. Private emails or personal phone numbers are never guessed.</span>
      </div>

      {/* 1. Loading State */}
      {isLoading && (
        <div className="p-8 rounded-2xl bg-charcoal-900/50 border border-brand-border text-center space-y-3">
          <div className="w-9 h-9 rounded-xl bg-charcoal-850 border border-coral-accent/30 flex items-center justify-center mx-auto text-coral-accent animate-spin">
            <RefreshCw className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h4 className="font-display font-bold text-sm text-brand-primary">
              Searching Public Recruiter Profiles...
            </h4>
            <p className="text-xs text-brand-secondary max-w-sm mx-auto leading-relaxed">
              Searching public professional sources, checking company association, and ranking contacts by role alignment with "{jobTitle}".
            </p>
          </div>
        </div>
      )}

      {/* 2. Error State */}
      {!isLoading && error && (
        <div className="p-6 rounded-2xl bg-charcoal-900/50 border border-brand-border space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-brand-warning shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-display font-bold text-xs text-brand-primary">
                Unable to find recruiter contacts right now
              </h4>
              <p className="text-xs text-brand-secondary leading-relaxed">
                {error}. The general company description and job application details are still available.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleManualSearch}
            className="px-3.5 py-1.5 rounded-xl btn-coral text-xs font-bold text-charcoal-950 cursor-pointer shadow-md hover:scale-105 transition-all"
          >
            Try Again
          </button>
        </div>
      )}

      {/* 3. Empty State (No Contacts Found) */}
      {!isLoading && !error && hasSearched && contacts.length === 0 && (
        <div className="p-6 rounded-2xl bg-charcoal-900/50 border border-brand-border space-y-4">
          <div className="flex items-start gap-3">
            <Users className="w-5 h-5 text-brand-muted shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-brand-secondary">
              <p className="font-bold text-brand-primary">
                We couldn't find a relevant public recruiter contact for this company.
              </p>
              <p>You can try:</p>
              <ul className="list-disc list-inside space-y-0.5 text-brand-muted pl-1">
                <li>Search again with broader criteria</li>
                <li>Visit the company's official career portal</li>
                <li>Explore public company profiles on LinkedIn</li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleManualSearch}
              className="px-3 py-1.5 rounded-xl btn-coral text-xs font-bold text-charcoal-950 cursor-pointer"
            >
              Search Again
            </button>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${company} careers jobs`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>View Careers Page</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${company} recruiter`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <LinkedInIcon className="w-3 h-3 text-[#0A66C2]" />
              <span>Visit Company LinkedIn</span>
            </a>
          </div>
        </div>
      )}

      {/* 4. Discovered Contact Cards Grid */}
      {!isLoading && !error && contacts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contacts.map((recruiter) => {
            const hasLinkedIn = Boolean(recruiter.linkedin_url && recruiter.linkedin_url.startsWith('http'));
            const hasEmail = Boolean(recruiter.email && recruiter.email.trim());
            const hasPhone = Boolean(recruiter.phone && recruiter.phone.trim());

            return (
              <div
                key={recruiter.id || recruiter.name}
                className="p-5 rounded-2xl bg-charcoal-850/90 border border-brand-border hover:border-coral-accent/40 transition-all flex flex-col justify-between space-y-4 shadow-lg group"
              >
                {/* Top Section: Avatar, Name, Role, Relevance */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center font-display font-black text-sm shrink-0 ${
                        recruiter.is_channel
                          ? 'bg-charcoal-800 border-brand-border text-brand-secondary'
                          : 'bg-charcoal-800 border-coral-accent/30 text-coral-accent'
                      }`}>
                        {recruiter.is_channel ? (
                          <Building2 className="w-5 h-5 text-coral-accent" />
                        ) : (
                          recruiter.name?.charAt(0) || '👤'
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="font-display font-bold text-sm text-brand-primary group-hover:text-coral-accent transition-colors">
                            {recruiter.name}
                          </h4>
                          {recruiter.is_channel && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-charcoal-800 border border-brand-border text-brand-secondary font-mono">
                              Company Channel
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-brand-secondary font-medium mt-0.5 leading-snug">
                          {recruiter.is_channel ? 'Company Recruitment Channel' : recruiter.role}
                        </p>
                        <div className="flex items-center gap-1 text-[11px] text-brand-muted mt-1">
                          <Building2 className="w-3 h-3 text-brand-muted" />
                          <span>{recruiter.company || company}</span>
                        </div>
                      </div>
                    </div>

                    {/* Relevance Badge */}
                    <span
                      className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 border ${
                        recruiter.relevance === 'High'
                          ? 'bg-coral-accent/15 text-coral-accent border-coral-accent/30'
                          : 'bg-charcoal-800 text-brand-secondary border-brand-border'
                      }`}
                      title={recruiter.relevance === 'High' ? 'Direct match for target engineering role' : 'General recruitment contact'}
                    >
                      {recruiter.relevance || 'High'} Relevance
                    </span>
                  </div>

                  {/* Location if available */}
                  {recruiter.location && (
                    <div className="flex items-center gap-1.5 text-xs text-brand-muted mt-3 pl-0.5">
                      <MapPin className="w-3.5 h-3.5 text-brand-muted" />
                      <span>{recruiter.location}</span>
                    </div>
                  )}

                  {/* Verification Status & Source */}
                  <div className="mt-3 pt-2.5 border-t border-brand-border/60 flex items-center justify-between text-[11px] font-mono text-brand-muted">
                    <span className="flex items-center gap-1.5 text-brand-muted">
                      {recruiter.verified ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400 font-medium">Verified Profile</span>
                        </>
                      ) : (
                        <span>Source: {recruiter.source || 'Public Professional Directory'}</span>
                      )}
                    </span>
                  </div>

                  {/* Contact Channels (LinkedIn / Email / Phone) */}
                  <div className="mt-3 space-y-2 text-xs">
                    {/* LinkedIn */}
                    <div className="flex items-center justify-between p-2 rounded-xl bg-charcoal-900/60 border border-brand-border/60">
                      <div className="flex items-center gap-2 text-brand-secondary">
                        <LinkedInIcon className="w-3.5 h-3.5 text-[#0A66C2] shrink-0" />
                        <span className="font-medium">LinkedIn</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleLinkedInClick(e, recruiter, company)}
                        className="flex items-center gap-1 text-[11px] font-bold text-[#0A66C2] hover:underline cursor-pointer"
                        title={hasLinkedIn ? "Open direct LinkedIn profile" : "Search recruiter on LinkedIn"}
                      >
                        <span>{hasLinkedIn ? "View Profile" : "Find on LinkedIn"}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Email */}
                    <div className="flex items-center justify-between p-2 rounded-xl bg-charcoal-900/60 border border-brand-border/60">
                      <div className="flex items-center gap-2 text-brand-secondary truncate">
                        <Mail className="w-3.5 h-3.5 text-coral-accent shrink-0" />
                        <span className="truncate">{hasEmail ? recruiter.email : 'Email'}</span>
                      </div>
                      {!hasEmail && (
                        <span className="text-[11px] text-brand-muted italic shrink-0">Not publicly available</span>
                      )}
                    </div>

                    {/* Phone */}
                    <div className="flex items-center justify-between p-2 rounded-xl bg-charcoal-900/60 border border-brand-border/60">
                      <div className="flex items-center gap-2 text-brand-secondary truncate">
                        <Phone className="w-3.5 h-3.5 text-brand-muted shrink-0" />
                        <span className="truncate">{hasPhone ? recruiter.phone : 'Phone'}</span>
                      </div>
                      {hasPhone ? (
                        <a
                          href={`tel:${recruiter.phone}`}
                          className="text-[11px] font-bold text-coral-accent hover:underline cursor-pointer"
                        >
                          Call
                        </a>
                      ) : (
                        <span className="text-[11px] text-brand-muted italic shrink-0">Not publicly available</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions: Cold Email + LinkedIn Message */}
                <div className="pt-3 border-t border-brand-border grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleOutreachClick(e, recruiter, 'Email')}
                    className="py-2 px-2.5 rounded-xl bg-charcoal-800 hover:bg-charcoal-750 border border-coral-accent/30 text-coral-accent hover:text-coral-hover text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm hover:scale-[1.02]"
                    title="Generate authentic personalized cold email"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Cold Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleOutreachClick(e, recruiter, 'LinkedIn')}
                    className="py-2 px-2.5 rounded-xl bg-[#0A66C2]/15 hover:bg-[#0A66C2]/25 border border-[#0A66C2]/40 text-[#0A66C2] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm hover:scale-[1.02]"
                    title="Generate tailored LinkedIn connection note"
                  >
                    <LinkedInIcon className="w-3.5 h-3.5" />
                    <span>LinkedIn Message</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
