import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRightLeft,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Play,
  RefreshCw,
  Rocket,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { DEFAULT_PUBLIC_CONTENT } from '../../data/defaultPublicContent';
import type { AuthStatusResponse } from '../../lib/api';
import { formatCompactNumber } from '../../lib/format';
import { isSafeImageUrl, isSafePublicUrl } from '../../lib/publicContentValidation';
import type {
  ActivityFeedItem,
  PublicButtonConfig,
  PublicCompanyProfile,
  PublicContent,
  PublicFeatureIcon,
  PublicPolicyKey,
  PublicSectionId,
} from '../../types/mik';
import { ModalDialog } from '../common/FeedbackUI';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface LandingPageProps {
  totalCapital: number;
  activeMitra: number;
  activeTargets: number;
  activities: ActivityFeedItem[];
  isOnline?: boolean;
  authStatus: AuthStatusResponse | null;
  content?: PublicContent;
  companyProfile?: PublicCompanyProfile;
  previewMode?: boolean;
  previewMobile?: boolean;
  onRefreshPublic: () => Promise<void>;
  onLogin: (payload: {
    identifier: string;
    password: string;
    totpCode?: string;
  }) => Promise<{ ok: boolean; requires2FA?: boolean; message: string }>;
  onRegisterUser: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'investor' | 'mitra';
  }) => Promise<{ ok: boolean; message: string }>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

function renderFeatureIcon(icon: PublicFeatureIcon): ReactNode {
  switch (icon) {
    case 'users':
      return <Users className="h-9 w-9" />;
    case 'trending':
      return <TrendingUp className="h-9 w-9" />;
    case 'shield':
      return <ShieldCheck className="h-9 w-9" />;
    case 'wallet':
      return <Wallet className="h-9 w-9" />;
    case 'rocket':
      return <Rocket className="h-9 w-9" />;
    case 'globe':
      return <Globe className="h-9 w-9" />;
    case 'check':
      return <CheckCircle2 className="h-9 w-9" />;
    case 'layers':
      return <Layers className="h-9 w-9" />;
    default:
      return <BarChart3 className="h-9 w-9" />;
  }
}

export function LandingPage({
  totalCapital,
  activeMitra,
  activeTargets,
  activities,
  isOnline = true,
  authStatus,
  content = DEFAULT_PUBLIC_CONTENT,
  companyProfile,
  previewMode = false,
  previewMobile = false,
  onRefreshPublic,
  onLogin,
  onRegisterUser,
  onNotify,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showFloating, setShowFloating] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [infoTopicKey, setInfoTopicKey] = useState<PublicPolicyKey | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const typedWords = useMemo(
    () => (content.hero.typedWords.length > 0 ? content.hero.typedWords : DEFAULT_PUBLIC_CONTENT.hero.typedWords),
    [content.hero.typedWords],
  );

  // Animated hero typed text
  const [wordIndex, setWordIndex] = useState(0);
  const [charCount, setCharCount] = useState(typedWords[0].length);
  const [deleting, setDeleting] = useState(false);

  // Animated counters
  const [displayCapital, setDisplayCapital] = useState(totalCapital);
  const [displayMitra, setDisplayMitra] = useState(activeMitra);
  const [displayTargets, setDisplayTargets] = useState(activeTargets);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginTotp, setLoginTotp] = useState('');
  const [requires2FA, setRequires2FA] = useState(false);
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // DB diagnostic re-check state
  const [checkingDb, setCheckingDb] = useState(false);

  // Register form state
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState<'investor' | 'mitra'>('investor');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regTerms, setRegTerms] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirmPw, setShowRegConfirmPw] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Live feed refresh state
  const [feedRefreshing, setFeedRefreshing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const effectiveAppName =
    content.identity.useCompanyNameFromSettings && companyProfile?.companyName
      ? companyProfile.companyName
      : content.identity.appName;

  const effectiveContact = {
    email:
      content.contact.useCompanySettings && companyProfile?.email
        ? companyProfile.email
        : content.contact.email,
    phone:
      content.contact.useCompanySettings && companyProfile?.phone
        ? companyProfile.phone
        : content.contact.phone,
    address:
      content.contact.useCompanySettings && companyProfile?.address
        ? companyProfile.address
        : content.contact.address,
    website:
      content.contact.useCompanySettings && companyProfile?.website
        ? companyProfile.website
        : content.contact.website,
    whatsapp: content.contact.whatsapp,
    note: content.contact.note,
  };

  // Sync browser document title & meta description on live page only
  useEffect(() => {
    if (previewMode) return;
    if (content.identity.metaTitle) {
      document.title = content.identity.metaTitle;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && content.identity.metaDescription) {
      metaDesc.setAttribute('content', content.identity.metaDescription);
    }
  }, [content.identity.metaDescription, content.identity.metaTitle, previewMode]);

  // Reset typed index safely when words list changes
  useEffect(() => {
    setWordIndex(0);
    setCharCount(typedWords[0]?.length || 0);
    setDeleting(false);
  }, [typedWords]);

  // Typed effect
  useEffect(() => {
    const safeIdx = wordIndex % typedWords.length;
    const currentWord = typedWords[safeIdx] || '';
    const delay = deleting ? 55 : charCount === currentWord.length ? 1500 : 95;
    const timer = window.setTimeout(() => {
      if (!deleting && charCount < currentWord.length) {
        setCharCount((c) => c + 1);
      } else if (!deleting && charCount === currentWord.length) {
        setDeleting(true);
      } else if (deleting && charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setDeleting(false);
        setWordIndex((i) => (i + 1) % typedWords.length);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [wordIndex, charCount, deleting, typedWords]);

  // Counter animation
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const duration = 1100;
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      setDisplayCapital(Math.floor(progress * totalCapital));
      setDisplayMitra(Math.floor(progress * activeMitra));
      setDisplayTargets(Math.floor(progress * activeTargets));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [totalCapital, activeMitra, activeTargets]);

  // Scroll listener for floating CTA & Back to top
  useEffect(() => {
    if (previewMode) {
      setShowFloating(true);
      return;
    }
    const onScroll = () => setShowFloating(window.scrollY > 500);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [previewMode]);

  // Subtle hero particles canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const nodes = Array.from({ length: 32 }, () => ({
      x: Math.random() * (canvas.width || 800),
      y: Math.random() * (canvas.height || 600),
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > canvas.width) a.vx *= -1;
        if (a.y < 0 || a.y > canvas.height) a.vy *= -1;

        ctx.beginPath();
        ctx.arc(a.x, a.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fill();

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(255,255,255,${0.25 * (1 - dist / 130)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      animId = requestAnimationFrame(draw);
    };
    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleActionClick = (btn: PublicButtonConfig) => {
    if (btn.action === 'register') {
      if (previewMode) return void onNotify('Pratinjau: tombol akan membuka modal Pendaftaran.', 'info');
      setRegError(null);
      setRegisterOpen(true);
      return;
    }
    if (btn.action === 'login') {
      if (previewMode) return void onNotify('Pratinjau: tombol akan membuka modal Login.', 'info');
      setLoginNotice(null);
      setLoginOpen(true);
      return;
    }
    if (btn.action === 'demo') {
      setInfoTopicKey('demo');
      return;
    }
    if (btn.action === 'anchor' && btn.url && isSafePublicUrl(btn.url, true)) {
      if (previewMode) return void onNotify(`Pratinjau: navigasi ke ${btn.url}.`, 'info');
      const id = btn.url.replace(/^#/, '');
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (btn.action === 'external' && btn.url && isSafePublicUrl(btn.url, true)) {
      if (previewMode) return void onNotify(`Pratinjau: tautan eksternal ${btn.url}.`, 'info');
      window.location.assign(btn.url);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginNotice(null);
    if (!loginIdentifier.trim() || !loginPassword) {
      setLoginNotice('Harap isi Email atau ID Akun dan password Anda.');
      return;
    }
    setLoginSubmitting(true);
    try {
      const res = await onLogin({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
        totpCode: requires2FA ? loginTotp.trim() : undefined,
      });
      if (res.requires2FA) {
        setRequires2FA(true);
        setLoginNotice(res.message);
      } else if (!res.ok) {
        setLoginNotice(res.message);
      } else {
        setLoginOpen(false);
        setLoginPassword('');
        setLoginTotp('');
        setRequires2FA(false);
      }
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleRecheckDb = async () => {
    setCheckingDb(true);
    try {
      await onRefreshPublic();
    } finally {
      setCheckingDb(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!regFirstName.trim() || !regEmail.trim() || !regPhone.trim()) {
      setRegError('Nama depan, email, dan nomor telepon wajib diisi.');
      return;
    }
    if (regPassword.length < 8) {
      setRegError('Password minimal 8 karakter.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Konfirmasi password tidak cocok.');
      return;
    }
    if (!regTerms) {
      setRegError('Anda harus menyetujui Syarat & Ketentuan.');
      return;
    }

    setRegSubmitting(true);
    try {
      const res = await onRegisterUser({
        name: `${regFirstName.trim()} ${regLastName.trim()}`.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
        role: regRole,
      });
      if (!res.ok) {
        setRegError(res.message);
        return;
      }
      onNotify(res.message, 'success');
      setRegisterOpen(false);
      setRegFirstName('');
      setRegLastName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setRegConfirmPassword('');
      setRegTerms(false);
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleRefreshFeed = async () => {
    setFeedRefreshing(true);
    await onRefreshPublic();
    window.setTimeout(() => setFeedRefreshing(false), 450);
  };

  const scrollToTop = () => {
    if (!previewMode) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const logoSrc = content.identity.logoUrl && isSafeImageUrl(content.identity.logoUrl) ? content.identity.logoUrl : '';
  const heroImgSrc = content.hero.imageUrl && isSafeImageUrl(content.hero.imageUrl) ? content.hero.imageUrl : '';
  const ctaImgSrc = content.cta.imageUrl && isSafeImageUrl(content.cta.imageUrl) ? content.cta.imageUrl : '';
  const safeWebsite = effectiveContact.website && isSafePublicUrl(effectiveContact.website, false)
    ? effectiveContact.website
    : '';
  const safeWhatsappDigits = (effectiveContact.whatsapp || '').replace(/\D/g, '');

  const renderSection = (sectionId: PublicSectionId) => {
    switch (sectionId) {
      case 'features':
        if (!content.features.visible) return null;
        return (
          <section key="features" id="features" className="bg-white px-[5%] py-20">
            <div className="mx-auto max-w-6xl">
              <div className="mb-12 text-center">
                <h2 className="text-3xl font-extrabold text-slate-800 sm:text-4xl">{content.features.title}</h2>
                {content.features.subtitle && (
                  <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-500 sm:text-base">
                    {content.features.subtitle}
                  </p>
                )}
              </div>
              <div className={`grid grid-cols-1 gap-8 ${previewMobile ? '' : 'md:grid-cols-3'}`}>
                {content.features.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-lg shadow-slate-200/60 transition hover:-translate-y-2"
                  >
                    <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-white">
                      {renderFeatureIcon(item.icon)}
                    </div>
                    <h3 className="mb-3 text-xl font-bold text-slate-800">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-slate-500">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'how-it-works':
        if (!content.howItWorks.visible) return null;
        return (
          <section key="how-it-works" id="how-it-works" className="bg-slate-50 px-[5%] py-20">
            <div className="mx-auto max-w-6xl">
              <div className="mb-12 text-center">
                <h2 className="text-3xl font-extrabold text-slate-800 sm:text-4xl">{content.howItWorks.title}</h2>
                {content.howItWorks.subtitle && (
                  <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-500 sm:text-base">
                    {content.howItWorks.subtitle}
                  </p>
                )}
              </div>
              <div className={`grid grid-cols-1 gap-8 ${previewMobile ? '' : 'md:grid-cols-3'}`}>
                {content.howItWorks.steps.map((s) => (
                  <div key={s.id} className="text-center">
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-2xl font-extrabold text-white shadow-md">
                      {s.num}
                    </div>
                    <h3 className="mb-2 text-lg font-bold text-slate-800">{s.title}</h3>
                    <p className="text-sm text-slate-600">{s.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'live-feed':
        if (!content.liveFeed.visible) return null;
        return (
          <section key="live-feed" id="live-feed" className="bg-white px-[5%] py-20">
            <div className="mx-auto max-w-3xl">
              <div className="mb-8 flex items-center justify-between gap-3">
                <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl">{content.liveFeed.title}</h2>
                <button
                  type="button"
                  onClick={() => void handleRefreshFeed()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-indigo-500 hover:text-indigo-600"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${feedRefreshing ? 'animate-spin' : ''}`} />
                  {content.liveFeed.refreshLabel}
                </button>
              </div>
              <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
                {activities.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">{content.liveFeed.emptyText}</p>
                ) : (
                  <div className="divide-y divide-slate-200/80">
                    {activities.map((act) => (
                      <div key={act.id} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-white">
                          <ArrowRightLeft className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-800">{act.text}</p>
                          <span className="text-xs text-slate-400">{act.date}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );

      case 'faq':
        if (!content.faq.visible) return null;
        return (
          <section key="faq" id="faq" className="bg-slate-50 px-[5%] py-20">
            <div className="mx-auto max-w-3xl">
              <div className="mb-10 text-center">
                <h2 className="text-3xl font-extrabold text-slate-800 sm:text-4xl">{content.faq.title}</h2>
                {content.faq.subtitle && <p className="mt-3 text-sm text-slate-500">{content.faq.subtitle}</p>}
              </div>
              <div className="space-y-3">
                {content.faq.items.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-slate-800 hover:bg-slate-50"
                      >
                        <span>{item.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'contact':
        if (!content.contact.visible) return null;
        return (
          <section key="contact" id="contact" className="bg-white px-[5%] py-20">
            <div className="mx-auto max-w-5xl">
              <div className="mb-10 text-center">
                <h2 className="text-3xl font-extrabold text-slate-800 sm:text-4xl">{content.contact.title}</h2>
                {content.contact.subtitle && <p className="mt-3 text-sm text-slate-500">{content.contact.subtitle}</p>}
              </div>
              <div className={`grid grid-cols-1 gap-5 ${previewMobile ? '' : 'md:grid-cols-3'}`}>
                {effectiveContact.email && (
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6">
                    <Mail className="mb-3 h-5 w-5 text-indigo-600" />
                    <p className="text-xs font-bold text-slate-400 uppercase">Email</p>
                    <a
                      href={`mailto:${effectiveContact.email}`}
                      className="mt-1 block break-all text-sm font-semibold text-slate-800 hover:text-indigo-600"
                    >
                      {effectiveContact.email}
                    </a>
                  </div>
                )}
                {effectiveContact.phone && (
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6">
                    <Phone className="mb-3 h-5 w-5 text-indigo-600" />
                    <p className="text-xs font-bold text-slate-400 uppercase">Telepon</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{effectiveContact.phone}</p>
                  </div>
                )}
                {effectiveContact.address && (
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6">
                    <MapPin className="mb-3 h-5 w-5 text-indigo-600" />
                    <p className="text-xs font-bold text-slate-400 uppercase">Alamat</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{effectiveContact.address}</p>
                  </div>
                )}
              </div>
              {(safeWebsite || safeWhatsappDigits || effectiveContact.note) && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
                  {safeWebsite && (
                    <a
                      href={safeWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 font-semibold text-indigo-600 hover:bg-indigo-50"
                    >
                      <Globe className="h-3.5 w-3.5" /> {safeWebsite}
                    </a>
                  )}
                  {safeWhatsappDigits && (
                    <a
                      href={`https://wa.me/${safeWhatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Hubungi WhatsApp
                    </a>
                  )}
                  {effectiveContact.note && <p className="w-full text-center text-slate-500">{effectiveContact.note}</p>}
                </div>
              )}
            </div>
          </section>
        );

      case 'cta':
        if (!content.cta.visible) return null;
        return (
          <section
            key="cta"
            className="relative overflow-hidden bg-gradient-to-r from-[#667eea] to-[#764ba2] px-[5%] py-20 text-center text-white"
          >
            {ctaImgSrc && (
              <img
                src={ctaImgSrc}
                alt={content.cta.imageAlt || content.cta.title}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
              />
            )}
            <div className="relative z-10 mx-auto max-w-3xl">
              <h2 className="text-3xl font-extrabold sm:text-4xl">{content.cta.title}</h2>
              {content.cta.subtitle && <p className="mt-4 text-lg text-white/90">{content.cta.subtitle}</p>}
              <button
                type="button"
                onClick={() => handleActionClick(content.cta.button)}
                className="mt-8 rounded-full bg-white px-8 py-4 text-base font-bold text-indigo-700 shadow-xl transition hover:-translate-y-0.5 hover:bg-amber-300 hover:text-slate-900"
              >
                {content.cta.button.label}
              </button>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-gradient-to-br from-[#667eea] to-[#764ba2] text-slate-900">
      {/* Navbar */}
      <nav
        className={`${previewMode ? 'sticky' : 'fixed'} top-0 right-0 left-0 z-40 border-b border-slate-100 bg-white/95 px-[5%] py-4 shadow-sm backdrop-blur-md`}
        aria-label="Navigasi utama"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToTop();
            }}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            {logoSrc && (
              <img
                src={logoSrc}
                alt={content.identity.logoAlt || effectiveAppName}
                className="h-9 w-9 rounded-xl object-contain"
              />
            )}
            <span className="bg-gradient-to-r from-[#667eea] to-[#764ba2] bg-clip-text text-xl font-extrabold text-transparent sm:text-2xl">
              {effectiveAppName}
            </span>
          </a>

          <button
            type="button"
            className={`rounded-xl p-2 text-indigo-600 transition hover:bg-indigo-50 ${previewMobile ? 'block' : 'lg:hidden'}`}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu navigasi"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>

          <div className={`${previewMobile ? 'hidden' : 'hidden lg:flex'} items-center gap-8`}>
            <div className="flex items-center gap-2">
              {content.navbar.links.map((ln) => {
                const safeHref = isSafePublicUrl(ln.href, true) ? ln.href : '#features';
                return (
                  <a
                    key={ln.id}
                    href={previewMode ? undefined : safeHref}
                    onClick={
                      previewMode
                        ? (e) => {
                            e.preventDefault();
                            onNotify(`Pratinjau navigasi: ${ln.label} -> ${safeHref}`, 'info');
                          }
                        : undefined
                    }
                    className="cursor-pointer rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600 whitespace-nowrap"
                  >
                    {ln.label}
                  </a>
                );
              })}
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {!isOnline && (
                <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">
                  Offline Cache
                </span>
              )}
              {!previewMode && <PWAInstallButton variant="light" />}
              <button
                type="button"
                onClick={() => handleActionClick({ label: content.navbar.loginLabel, action: 'login' })}
                className="rounded-full border-2 border-[#667eea] px-6 py-2 text-sm font-semibold text-[#667eea] transition hover:bg-[#667eea] hover:text-white whitespace-nowrap"
              >
                {content.navbar.loginLabel}
              </button>
              <button
                type="button"
                onClick={() => handleActionClick({ label: content.navbar.registerLabel, action: 'register' })}
                className="rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] px-6 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:-translate-y-0.5 whitespace-nowrap"
              >
                {content.navbar.registerLabel}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className={`mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 ${previewMobile ? '' : 'lg:hidden'}`}>
            {content.navbar.links.map((ln) => (
              <a
                key={ln.id}
                href={previewMode ? undefined : isSafePublicUrl(ln.href, true) ? ln.href : '#features'}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-indigo-50"
              >
                {ln.label}
              </a>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleActionClick({ label: content.navbar.loginLabel, action: 'login' });
                }}
                className="rounded-full border-2 border-[#667eea] py-2.5 text-sm font-semibold text-[#667eea]"
              >
                {content.navbar.loginLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleActionClick({ label: content.navbar.registerLabel, action: 'register' });
                }}
                className="rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] py-2.5 text-sm font-semibold text-white"
              >
                {content.navbar.registerLabel}
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      {content.hero.visible && (
        <section className={`relative flex ${previewMode ? 'min-h-[540px] pt-16' : 'min-h-screen pt-28'} items-center overflow-hidden px-[5%] pb-16`}>
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
          <div className={`relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 ${heroImgSrc && !previewMobile ? 'lg:grid-cols-12' : ''}`}>
            <div className={`${heroImgSrc && !previewMobile ? 'lg:col-span-7' : 'max-w-3xl'} text-white`}>
              <h1 className={`${previewMobile ? 'text-3xl' : 'text-4xl sm:text-5xl lg:text-6xl'} leading-tight font-extrabold`}>
                {content.hero.headingPrefix}{' '}
                <span className="inline-block border-r-2 border-amber-300 pr-1">
                  {(typedWords[wordIndex % typedWords.length] || '').slice(0, charCount)}
                </span>
                <br />
                {content.hero.headingMiddle}{' '}
                <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
                  {content.hero.headingHighlight}
                </span>
              </h1>
              <p className={`mt-6 max-w-2xl text-white/90 ${previewMobile ? 'text-sm' : 'text-lg'}`}>
                {content.hero.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleActionClick(content.hero.primaryButton)}
                  className="rounded-full bg-white px-7 py-3.5 text-sm font-bold text-indigo-700 shadow-xl transition hover:-translate-y-0.5 hover:bg-amber-300 hover:text-slate-900 sm:text-base"
                >
                  {content.hero.primaryButton.label}
                </button>
                <button
                  type="button"
                  onClick={() => handleActionClick(content.hero.secondaryButton)}
                  className="inline-flex items-center gap-2 rounded-full border-2 border-white/80 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/15 sm:text-base"
                >
                  <Play className="h-4 w-4" /> {content.hero.secondaryButton.label}
                </button>
                <button
                  type="button"
                  onClick={() => handleActionClick(content.hero.tertiaryButton)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  {content.hero.tertiaryButton.label}
                </button>
              </div>

              {content.hero.showStats && (
                <div className={`mt-10 grid grid-cols-1 gap-5 rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-md ${previewMobile ? '' : 'sm:grid-cols-3 sm:p-8'}`}>
                  <div className="text-center">
                    <span className="font-mono-num block text-3xl font-extrabold text-amber-300 sm:text-4xl">
                      {formatCompactNumber(displayCapital)}
                    </span>
                    <span className="mt-1 block text-xs font-medium text-white/80">{content.hero.statsLabels.capital}</span>
                  </div>
                  <div className="text-center">
                    <span className="font-mono-num block text-3xl font-extrabold text-amber-300 sm:text-4xl">
                      {displayMitra}
                    </span>
                    <span className="mt-1 block text-xs font-medium text-white/80">{content.hero.statsLabels.mitra}</span>
                  </div>
                  <div className="text-center">
                    <span className="font-mono-num block text-3xl font-extrabold text-amber-300 sm:text-4xl">
                      {displayTargets}
                    </span>
                    <span className="mt-1 block text-xs font-medium text-white/80">{content.hero.statsLabels.targets}</span>
                  </div>
                </div>
              )}
            </div>

            {heroImgSrc && (
              <div className={previewMobile ? '' : 'lg:col-span-5'}>
                <img
                  src={heroImgSrc}
                  alt={content.hero.imageAlt || effectiveAppName}
                  className="mx-auto max-h-[420px] w-full rounded-3xl border border-white/25 object-cover shadow-2xl"
                />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Dynamic ordered sections */}
      {content.sectionOrder.map((id) => renderSection(id))}

      {/* Footer */}
      <footer className="bg-slate-900 px-[5%] pt-12 pb-6 text-white">
        <div
          className={`mx-auto mb-8 grid max-w-6xl grid-cols-1 gap-8 ${previewMobile ? '' : 'sm:grid-cols-2 lg:grid-cols-4'}`}
        >
          <div>
            <div className="flex items-center gap-2.5">
              {logoSrc && (
                <img src={logoSrc} alt={content.identity.logoAlt || effectiveAppName} className="h-8 w-8 rounded-lg object-contain" />
              )}
              <div className="bg-gradient-to-r from-[#667eea] to-[#a78bfa] bg-clip-text text-xl font-extrabold text-transparent">
                {effectiveAppName}
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-400">{content.footer.description}</p>
          </div>
          {content.footer.groups.map((grp) => (
            <div key={grp.id}>
              <h4 className="mb-3 text-sm font-bold text-white">{grp.title}</h4>
              <div className="flex flex-col gap-2 text-sm text-slate-400">
                {grp.links.map((ln) => {
                  if (ln.kind === 'modal') {
                    return (
                      <button
                        key={ln.id}
                        type="button"
                        onClick={() => setInfoTopicKey(ln.target as PublicPolicyKey)}
                        className="text-left hover:text-white"
                      >
                        {ln.label}
                      </button>
                    );
                  }
                  const safeHref = isSafePublicUrl(ln.target, true) ? ln.target : '#features';
                  return (
                    <a
                      key={ln.id}
                      href={previewMode ? undefined : safeHref}
                      target={ln.kind === 'external' && !previewMode ? '_blank' : undefined}
                      rel={ln.kind === 'external' ? 'noopener noreferrer' : undefined}
                      onClick={
                        previewMode
                          ? (e) => {
                              e.preventDefault();
                              onNotify(`Pratinjau tautan footer: ${ln.label} -> ${safeHref}`, 'info');
                            }
                          : undefined
                      }
                      className="cursor-pointer hover:text-white"
                    >
                      {ln.label}
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-slate-800 pt-6 text-center text-xs text-slate-400">
          {content.footer.copyright}
        </div>
      </footer>

      {/* Floating CTA (hidden in preview overlay to avoid covering editor frame) */}
      {!previewMode && content.floatingCta.visible && (
        <div
          className={`fixed right-6 bottom-6 z-30 flex items-center gap-4 rounded-full bg-white px-5 py-3 shadow-2xl transition-all duration-300 ${
            showFloating ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-24 opacity-0'
          }`}
        >
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 sm:text-sm">
            <Rocket className="h-4 w-4 text-indigo-600" /> {content.floatingCta.text}
          </span>
          <button
            type="button"
            onClick={() => handleActionClick(content.floatingCta.button)}
            className="rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] px-4 py-2 text-xs font-bold text-white"
          >
            {content.floatingCta.button.label}
          </button>
        </div>
      )}

      {/* Back to Top */}
      {!previewMode && content.footer.showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Kembali ke atas"
          className={`fixed bottom-6 left-6 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-white text-indigo-600 shadow-xl transition-all duration-300 hover:-translate-y-1 ${
            showFloating ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}

      {/* Login Modal */}
      {!previewMode && (
        <ModalDialog open={loginOpen} title={`Login ke ${effectiveAppName}`} onClose={() => setLoginOpen(false)} maxWidth="max-w-md">
          {authStatus && !authStatus.mysqlConnected && (
            <div className="mb-4 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
              <p>
                <strong>Koneksi MySQL Belum Aktif:</strong>{' '}
                {authStatus.dbError ||
                  'Atur MYSQL_URL atau variabel MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, dan MYSQL_DATABASE pada secret/environment backend.'}
              </p>
              {authStatus.missingVars && authStatus.missingVars.length > 0 && (
                <p className="text-[11px] text-amber-900">
                  Variabel wajib belum terisi:{' '}
                  <span className="font-mono font-semibold">{authStatus.missingVars.join(', ')}</span>
                </p>
              )}
              <p className="text-[11px] text-amber-900">
                Login tetap dinonaktifkan sampai database terhubung (tidak ada bypass atau login demo).
              </p>
              <button
                type="button"
                onClick={() => void handleRecheckDb()}
                disabled={checkingDb}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-[11px] font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${checkingDb ? 'animate-spin' : ''}`} />
                {checkingDb ? 'Memeriksa...' : 'Periksa Koneksi Ulang'}
              </button>
            </div>
          )}

          {authStatus?.mysqlConnected && authStatus.bootstrapError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-900">
              <strong>Konfigurasi Bootstrap Admin Belum Valid:</strong> {authStatus.bootstrapError}
            </div>
          )}

          {authStatus?.mysqlConnected && authStatus.needsBootstrap && !authStatus.bootstrapError && (
            <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs leading-relaxed text-indigo-950">
              <p className="font-bold">Akun Admin Awal (admin-dev) Belum Diinisialisasi</p>
              <p className="mt-1 text-[11px] text-indigo-900">
                Demi keamanan, akun <strong>admin-dev</strong> hanya dibuat satu kali oleh bootstrap backend dari secret{' '}
                <span className="font-mono font-semibold">MIK_BOOTSTRAP_ADMIN_PASSWORD</span> (min. 8 karakter dengan
                huruf & angka). Atur secret tersebut di environment backend lalu jalankan{' '}
                <span className="font-mono font-semibold">npm run db:migrate</span> atau mulai ulang server.
              </p>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="loginIdentifier" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Email atau ID Akun (admin-dev)
              </label>
              <input
                id="loginIdentifier"
                type="text"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="Masukkan email atau admin-dev"
                required
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="loginPassword" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Password
              </label>
              <div className="relative">
                <input
                  id="loginPassword"
                  type={showLoginPw ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password"
                  required
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                  aria-label="Tampilkan atau sembunyikan password"
                >
                  {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {requires2FA && (
              <div>
                <label htmlFor="loginTotp" className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Kode 2FA (6 Digit Authenticator)
                </label>
                <input
                  id="loginTotp"
                  type="text"
                  pattern="\d{6}"
                  maxLength={6}
                  value={loginTotp}
                  onChange={(e) => setLoginTotp(e.target.value)}
                  placeholder="123456"
                  required
                  className="font-mono-num w-full rounded-xl border border-indigo-300 bg-indigo-50/40 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div className="text-right">
              <button
                type="button"
                onClick={() => {
                  setLoginOpen(false);
                  setInfoTopicKey('forgot');
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Lupa Password?
              </button>
            </div>

            {loginNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                {loginNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={loginSubmitting || Boolean(authStatus && !authStatus.mysqlConnected)}
              className="w-full rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loginSubmitting ? 'Memverifikasi...' : 'Login'}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            Belum punya akun?{' '}
            <button
              type="button"
              onClick={() => {
                setLoginOpen(false);
                setRegisterOpen(true);
              }}
              className="font-bold text-indigo-600 hover:underline"
            >
              Daftar Sekarang
            </button>
          </div>
        </ModalDialog>
      )}

      {/* Register Modal */}
      {!previewMode && (
        <ModalDialog
          open={registerOpen}
          title="Daftar Akun Baru"
          onClose={() => setRegisterOpen(false)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="registerFirstName" className="mb-1 block text-xs font-semibold text-slate-600">
                  Nama Depan
                </label>
                <input
                  id="registerFirstName"
                  type="text"
                  value={regFirstName}
                  onChange={(e) => setRegFirstName(e.target.value)}
                  placeholder="Nama depan"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="registerLastName" className="mb-1 block text-xs font-semibold text-slate-600">
                  Nama Belakang
                </label>
                <input
                  id="registerLastName"
                  type="text"
                  value={regLastName}
                  onChange={(e) => setRegLastName(e.target.value)}
                  placeholder="Nama belakang"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="registerEmail" className="mb-1 block text-xs font-semibold text-slate-600">
                Email
              </label>
              <input
                id="registerEmail"
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nama@email.com"
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="registerPhone" className="mb-1 block text-xs font-semibold text-slate-600">
                Nomor Telepon / WhatsApp
              </label>
              <input
                id="registerPhone"
                type="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="registerRole" className="mb-1 block text-xs font-semibold text-slate-600">
                Peran
              </label>
              <select
                id="registerRole"
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as 'investor' | 'mitra')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="investor">Investor</option>
                <option value="mitra">Mitra Operasional</option>
              </select>
            </div>

            <div>
              <label htmlFor="registerPassword" className="mb-1 block text-xs font-semibold text-slate-600">
                Password
              </label>
              <div className="relative">
                <input
                  id="registerPassword"
                  type={showRegPw ? 'text' : 'password'}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimal 8 karakter (huruf & angka)"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPw((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                  aria-label="Toggle password"
                >
                  {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="registerConfirmPassword" className="mb-1 block text-xs font-semibold text-slate-600">
                Konfirmasi Password
              </label>
              <div className="relative">
                <input
                  id="registerConfirmPassword"
                  type={showRegConfirmPw ? 'text' : 'password'}
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="Masukkan ulang password"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowRegConfirmPw((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                  aria-label="Toggle konfirmasi password"
                >
                  {showRegConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={regTerms}
                onChange={(e) => setRegTerms(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                required
              />
              <span>
                Saya setuju dengan{' '}
                <button
                  type="button"
                  onClick={() => setInfoTopicKey('terms')}
                  className="font-semibold text-indigo-600 hover:underline"
                >
                  Syarat & Ketentuan
                </button>
              </span>
            </label>

            {regError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{regError}</div>
            )}

            <button
              type="submit"
              disabled={regSubmitting}
              className="w-full rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
            >
              {regSubmitting ? 'Mendaftarkan...' : 'Daftar'}
            </button>
          </form>

          <div className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            Sudah punya akun?{' '}
            <button
              type="button"
              onClick={() => {
                setRegisterOpen(false);
                setLoginOpen(true);
              }}
              className="font-bold text-indigo-600 hover:underline"
            >
              Login
            </button>
          </div>
        </ModalDialog>
      )}

      {/* Info / Policy Modal */}
      <ModalDialog
        open={Boolean(infoTopicKey)}
        title={infoTopicKey ? content.policies[infoTopicKey]?.title || 'Informasi' : ''}
        onClose={() => setInfoTopicKey(null)}
        maxWidth="max-w-md"
      >
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
          {infoTopicKey ? content.policies[infoTopicKey]?.body : ''}
        </p>
        {infoTopicKey === 'kontak' && (effectiveContact.email || effectiveContact.phone || effectiveContact.address) && (
          <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
            {effectiveContact.email && (
              <p>
                <strong>Email:</strong> {effectiveContact.email}
              </p>
            )}
            {effectiveContact.phone && (
              <p>
                <strong>Telepon:</strong> {effectiveContact.phone}
              </p>
            )}
            {effectiveContact.address && (
              <p>
                <strong>Alamat:</strong> {effectiveContact.address}
              </p>
            )}
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          {!previewMode && infoTopicKey === 'demo' && (
            <button
              type="button"
              onClick={() => {
                setInfoTopicKey(null);
                setLoginOpen(true);
              }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Masuk untuk Mulai
            </button>
          )}
          <button
            type="button"
            onClick={() => setInfoTopicKey(null)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Tutup
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}
