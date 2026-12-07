import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  X
} from 'lucide-react';
import HireLogix3DCanvas from '../3d/HireLogix3DCanvas';

import { playClickSound, playSuccessSound } from '../../services/sound';
import {
  loginCandidate,
  registerCandidate,
  syncGoogleSessionWithBackend,
  requestPasswordReset,
  initAuthDatabase
} from '../../services/auth';
import { useFirebase } from '../../context/FirebaseContext';
import confetti from 'canvas-confetti';

const POPULAR_ROLES = [
  "Python Developer",
  "Full Stack AI Engineer",
  "Frontend Architect",
  "Cloud & DevOps Engineer",
  "Data Scientist"
];

export default function OnboardingLoginView({ onAuthSuccess, onComplete, showToast }) {
  const { signInWithGoogle, isSigningIn } = useFirebase();
  const [modalState, setModalState] = useState('cinematic');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [location, setLocation] = useState('India');
  const [skills, setSkills] = useState([]);
  const [newSkill, setNewSkill] = useState('');
  const [experienceYears, setExperienceYears] = useState(0);

  useEffect(() => {
    if (typeof initAuthDatabase === 'function') {
      initAuthDatabase();
    }
  }, []);

  const handleNotifySuccess = (profileData) => {
    if (profileData?._authMeta?.firebaseEmailDisabled) {
      showToast?.(
        'Signed in via local server DB. Enable Email/Password in Firebase Console (or use Google Sign-In) for permanent cloud persistence across restarts.',
        'info'
      );
    } else if (profileData?._authMeta?.storage === 'firebase-cloud' && !profileData?._authMeta?.emailVerified) {
      showToast?.(
        'Account saved in Firebase Cloud! Check your inbox to verify your email for full cloud sync.',
        'info'
      );
    }
    if (typeof onAuthSuccess === 'function') {
      onAuthSuccess(profileData);
    } else if (typeof onComplete === 'function') {
      onComplete(profileData);
    }
  };

  const handleGoogleSignIn = async () => {
    playClickSound();
    setErrorMessage('');
    setInfoMessage('');
    try {
      const user = await signInWithGoogle();
      const synced = await syncGoogleSessionWithBackend(user);
      playSuccessSound();
      handleNotifySuccess({
        ...synced.profile,
        name: user.displayName || synced.profile?.name,
        email: user.email || synced.profile?.email
      });
    } catch (err) {
      const msg = err?.message || 'Google Sign-In was cancelled.';
      setErrorMessage(msg);
      showToast?.(msg, 'warning');
    }
  };

  const handleForgotPassword = async () => {
    playClickSound();
    setErrorMessage('');
    setInfoMessage('');
    try {
      const result = await requestPasswordReset(email);
      setInfoMessage(result.message);
    } catch (err) {
      setErrorMessage(err?.message || 'Could not send password reset link.');
    }
  };

  const handleLoginSubmit = async (e) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setErrorMessage('');
    setInfoMessage('');
    setIsSubmitting(true);

    try {
      const profile = await loginCandidate(email, password, { rememberMe });
      playSuccessSound();
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.5 },
        colors: ['#FF6B4A', '#FFE1D8', '#171717', '#FFFFFF']
      });

      handleNotifySuccess(profile);
    } catch (err) {
      setErrorMessage(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setErrorMessage('');
    setInfoMessage('');

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);

    try {
      const profileData = {
        name: name.trim() || 'Candidate',
        email: email.trim(),
        phone: '',
        target_roles: [targetRole.trim() || 'Software Engineer'],
        target_role: targetRole.trim() || 'Software Engineer',
        skills: skills.length ? skills : [],
        total_experience_years: Number(experienceYears) || 0,
        location: location.trim() || 'India',
        target_salary: '',
        education: [],
        summary: Number(experienceYears) > 0
          ? `${targetRole} with ${experienceYears}+ years of experience.`
          : `Candidate targeting ${targetRole} roles.`
      };

      const cleanProfile = await registerCandidate(email, password, profileData, { rememberMe });

      playSuccessSound();
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.5 },
        colors: ['#FF6B4A', '#FFE1D8', '#171717', '#FFFFFF']
      });

      handleNotifySuccess(cleanProfile);
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddSkill = (e) => {
    e?.preventDefault();
    const s = newSkill.trim();
    if (s && !skills.includes(s)) {
      playClickSound();
      setSkills([...skills, s]);
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (skill) => {
    playClickSound();
    setSkills(skills.filter(s => s !== skill));
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-charcoal-950 text-brand-primary font-sans relative overflow-hidden selection:bg-coral-accent selection:text-charcoal-950">
      
      {/* 3D Animated Background Canvas */}
      <HireLogix3DCanvas targetRole={targetRole} skills={skills} />


      {/* Top Floating Brand Header */}
      <header className="w-full p-6 lg:px-12 flex items-center justify-between relative z-20 pointer-events-auto">
        <div className="flex items-center gap-3 cursor-pointer group" onClick={() => playClickSound()}>
          <div className="w-11 h-11 rounded-2xl bg-charcoal-800 border border-coral-accent/40 shadow-xl shadow-coral-accent/20 flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform">
            <img src="/logo.png" alt="HireLogix" className="w-full h-full object-cover object-center" />
          </div>
          <div>
            <span className="font-display font-black text-xl tracking-tight text-brand-primary flex items-center gap-1.5 drop-shadow">
              HireLogix <span className="text-[10px] px-1.5 py-0.5 rounded bg-coral-accent text-charcoal-950 font-mono font-black">AI</span>
            </span>
            <span className="text-[10px] text-brand-muted font-mono block -mt-0.5 tracking-wider uppercase drop-shadow">
              Smart Career Intelligence
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            data-testid="header-login-btn"
            onClick={() => {
              playClickSound();
              setErrorMessage('');
              setModalState('login');
            }}
            className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-brand-secondary hover:text-brand-primary transition-colors cursor-pointer whitespace-nowrap"
          >
            Login
          </button>

          <button
            onClick={() => {
              playClickSound();
              setErrorMessage('');
              setModalState('register');
            }}
            className="px-4 py-1.5 rounded-xl bg-coral-accent hover:bg-coral-accent-hover text-charcoal-950 text-xs sm:text-sm font-bold shadow-lg shadow-coral-accent/20 transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </header>

      {/* Center Cinematic Hero Content */}
      {modalState === 'cinematic' && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.4 }}
          className="text-center z-20 px-4 max-w-3xl mx-auto my-auto flex flex-col items-center justify-center pointer-events-auto"
        >
          {/* Small badge above headline */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-charcoal-850/95 border border-coral-accent/30 text-coral-accent text-[11px] sm:text-xs font-mono font-semibold tracking-wider uppercase mb-5 shadow-lg">
            <Sparkles className="w-3.5 h-3.5 text-coral-accent" />
            <span>CAREER INTELLIGENCE PLATFORM</span>
          </div>

          {/* Hero Headline */}
          <h1 className="font-display font-black text-4xl sm:text-6xl lg:text-7xl text-brand-primary tracking-tight leading-[1.12] drop-shadow-2xl">
            Your Career, <span className="text-coral-accent">Smarter.</span>
          </h1>

          {/* Clear one-sentence explanation */}
          <p className="text-sm sm:text-base lg:text-lg text-brand-secondary mt-5 max-w-2xl mx-auto font-sans leading-relaxed drop-shadow">
            Find better-fit jobs, optimize your resume, connect with relevant recruiters, and manage every application from one intelligent workspace.
          </p>

          {/* Hero CTAs (Authentication Required — No Unauthenticated Workspace Bypass) */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mt-8 w-full sm:w-auto">
            {/* Primary Hero CTA: Firebase Google Sign-In */}
            <button
              type="button"
              data-testid="hero-google-signin-btn"
              disabled={isSigningIn}
              onClick={handleGoogleSignIn}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl btn-coral text-charcoal-950 font-display font-black text-sm shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <span>{isSigningIn ? 'Connecting Google...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Secondary Hero CTA: Email & Password Login */}
            <button
              type="button"
              data-testid="hero-email-login-btn"
              onClick={() => {
                playClickSound();
                setErrorMessage('');
                setModalState('login');
              }}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-charcoal-900/95 hover:bg-charcoal-800 border border-brand-border-dark text-brand-primary font-bold text-sm shadow-lg hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-4 h-4 text-coral-accent" />
              <span>Sign In with Email</span>
            </button>
          </div>

          {/* Compact Trust / Feature Row */}
          <div className="mt-9 pt-6 border-t border-brand-border-dark/60 w-full max-w-xl flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-mono text-brand-muted">
            <span className="flex items-center gap-1.5 text-brand-secondary">
              <CheckCircle2 className="w-3.5 h-3.5 text-coral-accent flex-shrink-0" />
              <span>JD Match</span>
            </span>
            <span className="flex items-center gap-1.5 text-brand-secondary">
              <CheckCircle2 className="w-3.5 h-3.5 text-coral-accent flex-shrink-0" />
              <span>ATS Analysis</span>
            </span>
            <span className="flex items-center gap-1.5 text-brand-secondary">
              <CheckCircle2 className="w-3.5 h-3.5 text-coral-accent flex-shrink-0" />
              <span>Recruiter Intelligence</span>
            </span>
            <span className="flex items-center gap-1.5 text-brand-secondary">
              <CheckCircle2 className="w-3.5 h-3.5 text-coral-accent flex-shrink-0" />
              <span>Application Tracking</span>
            </span>
          </div>
        </motion.div>
      )}

      {/* Modal Backdrop & Center Credential Window */}
      <AnimatePresence>
        {modalState !== 'cinematic' && (
          <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalState('cinematic')}
              className="fixed inset-0 bg-charcoal-950/60 backdrop-blur-sm z-40"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="relative z-50 max-w-md w-full mx-auto"
            >
              <div className="rounded-3xl p-7 sm:p-9 border border-brand-border-dark hover:border-coral-accent/40 backdrop-blur-md bg-charcoal-900/95 transition-all duration-300 shadow-2xl relative">
                <button
                  onClick={() => {
                    playClickSound();
                    setModalState('cinematic');
                  }}
                  className="absolute top-5 right-5 p-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 text-brand-muted hover:text-brand-primary border border-brand-border transition-all cursor-pointer"
                  title="Close and return to 3D View"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="flex flex-col items-center text-center mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-charcoal-800 border border-coral-accent/40 shadow-xl shadow-coral-accent/20 mb-3 flex items-center justify-center overflow-hidden">
                    <img src="/logo.png" alt="HireLogix" className="w-full h-full object-cover object-center" />
                  </div>
                  
                  <h2 className="font-display font-black text-2xl sm:text-3xl text-brand-primary tracking-tight flex items-center gap-1.5 drop-shadow">
                    {modalState === 'login' ? 'Candidate Login' : 'Create Profile'}
                  </h2>
                  <p className="text-xs text-brand-secondary mt-1 font-mono tracking-wide drop-shadow">
                    {modalState === 'login' ? 'Enter your credentials to access dashboard' : 'Build your candidate profile & skills vectorizer'}
                  </p>
                </div>

                {errorMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 p-3 rounded-xl bg-brand-danger/20 backdrop-blur-sm border border-brand-danger/40 text-brand-danger text-xs flex items-start gap-2 shadow-lg"
                  >
                    <AlertCircle className="w-4 h-4 text-brand-danger shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </motion.div>
                )}

                {infoMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 p-3 rounded-xl bg-emerald-500/15 backdrop-blur-sm border border-emerald-500/40 text-emerald-300 text-xs flex items-start gap-2 shadow-lg"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{infoMessage}</span>
                  </motion.div>
                )}

                {modalState === 'login' ? (
                  <form onSubmit={handleLoginSubmit} autoComplete="on" className="space-y-4">
                    <div>
                      <label htmlFor="login-email" className="text-xs font-semibold text-brand-primary block mb-1.5 flex items-center justify-between drop-shadow">
                        <span>Email Address</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-brand-muted absolute left-3.5 top-3" />
                        <input
                          id="login-email"
                          name="email"
                          type="email"
                          autoComplete="username"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setErrorMessage('');
                            setInfoMessage('');
                          }}
                          placeholder="yourname@gmail.com"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="login-password" className="text-xs font-semibold text-brand-primary flex items-center gap-2 drop-shadow">
                          <span>Password</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="text-xs text-brand-muted hover:text-coral-accent flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{showPassword ? 'Hide' : 'Show'}</span>
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-brand-muted absolute left-3.5 top-3" />
                        <input
                          id="login-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setErrorMessage('');
                          }}
                          placeholder="••••••••"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <label className="flex items-center gap-2 text-brand-secondary cursor-pointer select-none drop-shadow">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded accent-coral-accent"
                        />
                        <span>Remember me</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-coral-accent hover:underline font-medium cursor-pointer drop-shadow font-mono text-[11px]"
                      >
                        Forgot Password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 px-6 rounded-xl btn-coral text-charcoal-950 text-xs font-black shadow-lg cursor-pointer mt-3 flex items-center justify-center gap-2 tracking-wide disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99] transition-all"
                    >
                      <span>{isSubmitting ? 'Verifying Credentials...' : 'Sign In to Dashboard'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterSubmit} autoComplete="on" className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="register-name" className="text-xs font-semibold text-brand-primary block mb-1 drop-shadow">
                          Full Name <span className="text-brand-danger">*</span>
                        </label>
                        <input
                          id="register-name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          required
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            setErrorMessage('');
                          }}
                          placeholder="Your Name"
                          className="w-full px-3 py-2 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted"
                        />
                      </div>

                      <div>
                        <label htmlFor="register-email" className="text-xs font-semibold text-brand-primary block mb-1 drop-shadow">
                          Email Address <span className="text-brand-danger">*</span>
                        </label>
                        <input
                          id="register-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setErrorMessage('');
                          }}
                          placeholder="yourname@gmail.com"
                          className="w-full px-3 py-2 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="register-password" className="text-xs font-semibold text-brand-primary flex items-center gap-1.5 drop-shadow">
                          <span>Create Password <span className="text-brand-danger">*</span></span>
                          <span className="text-[10px] text-brand-muted font-normal">(Min 6 chars)</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="text-xs text-brand-muted hover:text-coral-accent flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{showPassword ? 'Hide' : 'Show'}</span>
                        </button>
                      </div>
                      <input
                        id="register-password"
                        name="new-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setErrorMessage('');
                        }}
                        placeholder="Enter strong password"
                        className="w-full px-3 py-2 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-brand-primary block mb-1 flex items-center justify-between drop-shadow">
                        <span>Target Role (Syncs 3D Globe)</span>
                        <span className="text-[10px] text-coral-accent font-mono">Live</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        placeholder="e.g. Python Developer"
                        className="w-full px-3.5 py-2 rounded-xl glass-input text-xs text-coral-accent font-bold"
                      />

                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {POPULAR_ROLES.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setTargetRole(r);
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-medium border transition-all cursor-pointer ${
                              targetRole.toLowerCase() === r.toLowerCase()
                                ? 'btn-coral text-charcoal-950 font-bold border-coral-accent shadow'
                                : 'bg-charcoal-850 text-brand-secondary border-brand-border hover:border-coral-accent/40'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-xs font-semibold text-brand-primary block mb-1 drop-shadow">Location</label>
                        <input
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="Bangalore, India"
                          className="w-full px-3 py-2 rounded-xl glass-input text-xs text-brand-primary"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-brand-primary block mb-1 drop-shadow">Experience</label>
                        <select
                          value={experienceYears}
                          onChange={(e) => setExperienceYears(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary"
                        >
                          <option value={0}>0 Years / Fresher</option>
                          <option value={1}>0 - 1 Year</option>
                          <option value={3}>2 - 4 Years</option>
                          <option value={5}>5 - 8 Years</option>
                          <option value={9}>8+ Years</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-brand-primary block mb-1 drop-shadow">
                        Key Technical Skills ({skills.length}):
                      </label>
                      <div className="flex flex-wrap gap-1 p-2 rounded-xl bg-charcoal-900 border border-brand-border min-h-[36px] mb-1.5">
                        {skills.length === 0 ? (
                          <span className="text-[10px] text-brand-muted font-mono">
                            Optional — add your real skills below or upload a resume after sign-in
                          </span>
                        ) : (
                          skills.map((sk) => (
                            <span key={sk} className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-charcoal-800 border border-coral-accent/30 text-coral-soft font-mono font-bold">
                              <span>{sk}</span>
                              <button type="button" onClick={() => handleRemoveSkill(sk)} className="hover:text-brand-danger font-bold ml-0.5">×</button>
                            </span>
                          ))
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newSkill}
                          onChange={(e) => setNewSkill(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddSkill(e)}
                          placeholder="Add skill (e.g. FastAPI, Docker)"
                          className="flex-1 px-3 py-1 rounded-lg glass-input text-xs text-brand-primary"
                        />
                        <button
                          type="button"
                          onClick={handleAddSkill}
                          className="px-3 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-coral-accent border border-coral-accent/30 text-xs font-bold transition-all cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-2.5 px-6 rounded-xl btn-coral text-charcoal-950 text-xs font-black shadow-lg cursor-pointer mt-1 flex items-center justify-center gap-2 disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99] transition-all"
                    >
                      <span>{isSubmitting ? 'Creating Profile...' : 'Create Secure Profile & Launch'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                <div className="pt-4 mt-4 border-t border-brand-border text-center text-xs text-brand-secondary drop-shadow">
                  {modalState === 'login' ? (
                    <span>
                      Don't have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setErrorMessage('');
                          setModalState('register');
                        }}
                        className="text-coral-accent font-bold hover:underline cursor-pointer transition-colors"
                      >
                        Create new account
                      </button>
                    </span>
                  ) : (
                    <span>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setErrorMessage('');
                          setModalState('login');
                        }}
                        className="text-coral-accent font-bold hover:underline cursor-pointer transition-colors"
                      >
                        Sign in here
                      </button>
                    </span>
                  )}
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
