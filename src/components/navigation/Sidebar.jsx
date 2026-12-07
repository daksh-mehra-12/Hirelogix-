import React from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Cpu,
  Search,
  FileCheck2,
  Wand2,
  KanbanSquare,
  Settings,
  Send,
  CheckCircle2,
  LogOut,
  Cloud
} from 'lucide-react';
import { playClickSound } from '../../services/sound';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'holographic', label: 'Holographic Scanner', icon: Cpu, badge: 'AI' },
  { id: 'search', label: 'Find Jobs', icon: Search, badge: 'Live' },
  { id: 'ats-analyzer', label: 'ATS Analyzer', icon: FileCheck2, badge: 'New' },
  { id: 'resume-tailor', label: 'Resume Tailor', icon: Wand2, badge: 'AI' },
  { id: 'outreach', label: 'Outreach & Letters', icon: Send, badge: 'AI' },
  { id: 'tracker', label: 'Applications', icon: KanbanSquare },
  { id: 'settings', label: 'Settings', icon: Settings }
];

export default function Sidebar({
  currentTab,
  setTab,
  profile,
  onSwitchProfile,
  firebaseUser,
  onConnectGoogle
}) {
  const getInitial = (name = "") => name.trim().charAt(0).toUpperCase() || "U";

  return (
    <aside className="hidden md:flex w-64 h-screen flex-shrink-0 flex-col justify-between p-4 border-r border-brand-border bg-charcoal-900/90 backdrop-blur-2xl z-30 sticky top-0">
      <div className="overflow-y-auto pr-1">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-3 py-3 mb-4 border-b border-brand-border pb-4 cursor-pointer group" onClick={() => setTab('dashboard')}>
          <div className="w-11 h-11 rounded-2xl bg-charcoal-800 border border-coral-accent/40 flex items-center justify-center shadow-lg shadow-coral-accent/15 overflow-hidden group-hover:scale-105 transition-transform">
            <img src="/logo.png" alt="HireLogix" className="w-full h-full object-cover object-center" />
          </div>
          <div>
            <div className="font-display font-black text-lg text-brand-primary tracking-tight flex items-center gap-1.5">
              HireLogix <span className="text-[10px] px-1.5 py-0.5 rounded bg-coral-accent text-charcoal-950 font-mono font-black">AI</span>
            </div>
            <div className="text-[11px] text-brand-muted font-medium">Career Command Suite</div>
          </div>
        </div>


        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  playClickSound();
                  setTab(item.id);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all relative cursor-pointer ${
                  isActive
                    ? 'text-brand-primary bg-charcoal-800 border border-coral-accent/40 shadow-sm'
                    : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 transition-transform duration-200 ${
                      isActive ? 'text-coral-accent scale-105' : 'text-brand-secondary'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>

                <div className="flex items-center gap-2">
                  {item.badge && (
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded-md font-mono font-bold ${
                        isActive
                          ? 'bg-charcoal-950 text-coral-accent border border-coral-accent/30'
                          : 'bg-charcoal-850 text-brand-muted'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-coral-accent" />
                  )}
                </div>

                {isActive && (
                  <motion.div
                    layoutId="activeIndicator"
                    className="absolute left-0 w-1 h-5 bg-coral-accent rounded-r-full"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Candidate Identity & Sign Out */}
      <div className="pt-3 border-t border-brand-border space-y-2">
        <div className="p-2.5 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2">
          <div
            className="flex items-center gap-2.5 cursor-pointer hover:opacity-90 transition-opacity"
            onClick={() => {
              playClickSound();
              setTab('settings');
            }}
            title="Open Settings & Profile"
          >
            <div className="w-8 h-8 rounded-xl bg-coral-accent text-charcoal-950 flex items-center justify-center font-black text-xs shadow-sm flex-shrink-0">
              {getInitial(profile?.name)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-brand-primary truncate">
                {profile?.name || 'Candidate'}
              </div>
              <div className="text-[10px] text-brand-muted truncate">
                {profile?.email || 'Logged in'}
              </div>
            </div>
          </div>

          {firebaseUser ? (
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 pt-1 border-t border-brand-border/60">
              <Cloud className="w-3 h-3 shrink-0" />
              <span className="truncate">Cloud Sync Active</span>
            </div>
          ) : (
            onConnectGoogle && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onConnectGoogle();
                }}
                className="w-full py-1.5 px-2.5 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-coral-accent/30 text-[10px] font-mono font-bold text-coral-accent flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Cloud className="w-3 h-3" />
                <span>Sync with Google</span>
              </button>
            )
          )}

          <div className="flex items-center justify-between pt-1 text-[10px] text-brand-muted border-t border-brand-border">
            <span className="flex items-center gap-1 text-coral-accent font-medium font-mono">
              <CheckCircle2 className="w-3 h-3 text-coral-accent" />
              <span>{profile?.skills?.length || 0} Skills</span>
            </span>
            <button
              onClick={onSwitchProfile}
              className="text-[10px] text-brand-secondary hover:text-brand-danger flex items-center gap-1 transition-colors cursor-pointer"
              title="Sign Out of Session"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
