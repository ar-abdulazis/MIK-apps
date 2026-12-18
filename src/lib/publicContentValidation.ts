import { DEFAULT_PUBLIC_CONTENT } from '../data/defaultPublicContent.ts';
import type {
  PublicButtonAction,
  PublicButtonConfig,
  PublicContent,
  PublicFeatureIcon,
  PublicPolicyKey,
  PublicSectionId,
} from '../types/mik.ts';

const VALID_SECTIONS: PublicSectionId[] = ['features', 'how-it-works', 'live-feed', 'faq', 'contact', 'cta'];
const VALID_ACTIONS: PublicButtonAction[] = ['register', 'login', 'demo', 'external', 'anchor'];
const VALID_ICONS: PublicFeatureIcon[] = [
  'chart',
  'users',
  'trending',
  'shield',
  'wallet',
  'rocket',
  'globe',
  'check',
  'layers',
];
const VALID_POLICY_KEYS: PublicPolicyKey[] = [
  'demo',
  'forgot',
  'harga',
  'faq',
  'tentang',
  'blog',
  'kontak',
  'privacy',
  'terms',
];

export function isSafePublicUrl(raw: string, allowAnchorAndMail = true): boolean {
  const value = raw.trim();
  if (!value) return true;
  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }
  if (allowAnchorAndMail) {
    if (value.startsWith('#')) return /^#[a-zA-Z0-9_-]+$/.test(value);
    if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(value)) return true;
    if (/^tel:[+0-9()\s-]+$/i.test(value)) return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeImageUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function asText(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizeButton(raw: unknown, fallback: PublicButtonConfig, fieldName: string, errors: string[]): PublicButtonConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const label = asText(obj.label, 80, fallback.label);
  const actionRaw = asText(obj.action, 20, fallback.action) as PublicButtonAction;
  const action = VALID_ACTIONS.includes(actionRaw) ? actionRaw : fallback.action;
  const url = asText(obj.url, 500, '');

  if (!label) {
    errors.push(`Label tombol "${fieldName}" wajib diisi.`);
  }
  if ((action === 'external' || action === 'anchor') && !url) {
    errors.push(`Tautan untuk tombol "${fieldName}" wajib diisi.`);
  } else if (url && !isSafePublicUrl(url, true)) {
    errors.push(`Tautan pada tombol "${fieldName}" tidak aman atau tidak valid (gunakan https://, /path, atau #anchor).`);
  }

  return { label: label || fallback.label, action, url: url || undefined };
}

export function validateAndNormalizePublicContent(raw: unknown): {
  ok: boolean;
  content: PublicContent;
  errors: string[];
} {
  const errors: string[] = [];
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const def = DEFAULT_PUBLIC_CONTENT;

  // Identity
  const idSrc = src.identity && typeof src.identity === 'object' ? (src.identity as Record<string, unknown>) : {};
  const appName = asText(idSrc.appName, 80, '');
  if (!appName) errors.push('Nama aplikasi pada bagian Identitas wajib diisi.');
  const logoUrl = asText(idSrc.logoUrl, 500, '');
  if (logoUrl && !isSafeImageUrl(logoUrl)) {
    errors.push('URL logo tidak valid. Gunakan gambar unggahan atau tautan http(s)://.');
  }
  const metaTitle = asText(idSrc.metaTitle, 140, '');
  if (!metaTitle) errors.push('Judul halaman (meta title) wajib diisi.');

  // Navbar
  const navSrc = src.navbar && typeof src.navbar === 'object' ? (src.navbar as Record<string, unknown>) : {};
  const rawNavLinks = Array.isArray(navSrc.links) ? navSrc.links.slice(0, 8) : def.navbar.links;
  const navLinks = rawNavLinks.map((item, idx) => {
    const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const id = asText(obj.id, 40, `nav-${idx + 1}`);
    const label = asText(obj.label, 40, '');
    const href = asText(obj.href, 300, '');
    if (!label) errors.push(`Label tautan navigasi #${idx + 1} wajib diisi.`);
    if (!href || !isSafePublicUrl(href, true)) {
      errors.push(`URL tautan navigasi "${label || `#${idx + 1}`}" tidak valid.`);
    }
    return { id, label: label || `Menu ${idx + 1}`, href: href || '#features' };
  });
  const loginLabel = asText(navSrc.loginLabel, 30, def.navbar.loginLabel);
  const registerLabel = asText(navSrc.registerLabel, 30, def.navbar.registerLabel);

  // Hero
  const heroSrc = src.hero && typeof src.hero === 'object' ? (src.hero as Record<string, unknown>) : {};
  const heroImageUrl = asText(heroSrc.imageUrl, 500, '');
  if (heroImageUrl && !isSafeImageUrl(heroImageUrl)) {
    errors.push('URL gambar hero tidak valid. Gunakan gambar unggahan atau tautan http(s)://.');
  }
  const headingPrefix = asText(heroSrc.headingPrefix, 80, '');
  if (!headingPrefix) errors.push('Judul utama hero (awalan) wajib diisi.');
  const heroSubtitle = asText(heroSrc.subtitle, 400, '');
  if (!heroSubtitle) errors.push('Deskripsi utama hero wajib diisi.');

  const typedWordsRaw = Array.isArray(heroSrc.typedWords)
    ? heroSrc.typedWords.map((w) => asText(w, 40, '')).filter(Boolean).slice(0, 8)
    : def.hero.typedWords;
  if (typedWordsRaw.length === 0) {
    errors.push('Minimal satu kata utama hero (animasi teks) wajib diisi.');
  }

  const statsSrc = heroSrc.statsLabels && typeof heroSrc.statsLabels === 'object'
    ? (heroSrc.statsLabels as Record<string, unknown>)
    : {};

  // Section order (guarantee all valid sections present once)
  const rawOrder = Array.isArray(src.sectionOrder) ? src.sectionOrder : def.sectionOrder;
  const seen = new Set<PublicSectionId>();
  const sectionOrder: PublicSectionId[] = [];
  for (const s of rawOrder) {
    const key = String(s) as PublicSectionId;
    if (VALID_SECTIONS.includes(key) && !seen.has(key)) {
      seen.add(key);
      sectionOrder.push(key);
    }
  }
  for (const s of VALID_SECTIONS) {
    if (!seen.has(s)) sectionOrder.push(s);
  }

  // Features
  const featSrc = src.features && typeof src.features === 'object' ? (src.features as Record<string, unknown>) : {};
  const featTitle = asText(featSrc.title, 120, '');
  const featVisible = featSrc.visible !== false;
  if (featVisible && !featTitle) errors.push('Judul bagian Fitur Unggulan wajib diisi saat bagian ditampilkan.');
  const rawFeatItems = Array.isArray(featSrc.items) ? featSrc.items.slice(0, 12) : def.features.items;
  const featItems = rawFeatItems.map((item, idx) => {
    const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const iconRaw = asText(obj.icon, 20, 'chart') as PublicFeatureIcon;
    const title = asText(obj.title, 100, '');
    const description = asText(obj.description, 320, '');
    if (featVisible && !title) errors.push(`Judul fitur #${idx + 1} wajib diisi.`);
    return {
      id: asText(obj.id, 40, `feat-${idx + 1}`),
      icon: VALID_ICONS.includes(iconRaw) ? iconRaw : 'chart',
      title: title || `Fitur ${idx + 1}`,
      description,
    };
  });

  // How It Works
  const howSrc = src.howItWorks && typeof src.howItWorks === 'object' ? (src.howItWorks as Record<string, unknown>) : {};
  const howTitle = asText(howSrc.title, 120, '');
  const howVisible = howSrc.visible !== false;
  if (howVisible && !howTitle) errors.push('Judul bagian Cara Kerja wajib diisi saat bagian ditampilkan.');
  const rawSteps = Array.isArray(howSrc.steps) ? howSrc.steps.slice(0, 8) : def.howItWorks.steps;
  const steps = rawSteps.map((item, idx) => {
    const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const title = asText(obj.title, 100, '');
    if (howVisible && !title) errors.push(`Judul langkah Cara Kerja #${idx + 1} wajib diisi.`);
    return {
      id: asText(obj.id, 40, `step-${idx + 1}`),
      num: asText(obj.num, 8, String(idx + 1)),
      title: title || `Langkah ${idx + 1}`,
      description: asText(obj.description, 320, ''),
    };
  });

  // Live Feed
  const feedSrc = src.liveFeed && typeof src.liveFeed === 'object' ? (src.liveFeed as Record<string, unknown>) : {};

  // FAQ
  const faqSrc = src.faq && typeof src.faq === 'object' ? (src.faq as Record<string, unknown>) : {};
  const faqVisible = Boolean(faqSrc.visible);
  const faqTitle = asText(faqSrc.title, 120, def.faq.title);
  if (faqVisible && !faqTitle) errors.push('Judul bagian FAQ wajib diisi saat bagian ditampilkan.');
  const rawFaqItems = Array.isArray(faqSrc.items) ? faqSrc.items.slice(0, 20) : def.faq.items;
  const faqItems = rawFaqItems.map((item, idx) => {
    const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const question = asText(obj.question, 220, '');
    const answer = asText(obj.answer, 1000, '');
    if (faqVisible && (!question || !answer)) {
      errors.push(`Pertanyaan dan jawaban FAQ #${idx + 1} wajib diisi.`);
    }
    return {
      id: asText(obj.id, 40, `faq-${idx + 1}`),
      question: question || `Pertanyaan #${idx + 1}`,
      answer,
    };
  });

  // Contact
  const contactSrc = src.contact && typeof src.contact === 'object' ? (src.contact as Record<string, unknown>) : {};
  const contactEmail = asText(contactSrc.email, 160, '');
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    errors.push('Format email kontak tidak valid.');
  }
  const contactWebsite = asText(contactSrc.website, 300, '');
  if (contactWebsite && !isSafePublicUrl(contactWebsite, false)) {
    errors.push('URL website kontak tidak valid (gunakan https:// atau http://).');
  }

  // CTA
  const ctaSrc = src.cta && typeof src.cta === 'object' ? (src.cta as Record<string, unknown>) : {};
  const ctaVisible = ctaSrc.visible !== false;
  const ctaTitle = asText(ctaSrc.title, 160, '');
  if (ctaVisible && !ctaTitle) errors.push('Judul bagian Ajakan Bertindak (CTA) wajib diisi saat bagian ditampilkan.');
  const ctaImageUrl = asText(ctaSrc.imageUrl, 500, '');
  if (ctaImageUrl && !isSafeImageUrl(ctaImageUrl)) {
    errors.push('URL gambar CTA tidak valid. Gunakan gambar unggahan atau tautan http(s)://.');
  }

  // Floating CTA
  const floatSrc = src.floatingCta && typeof src.floatingCta === 'object'
    ? (src.floatingCta as Record<string, unknown>)
    : {};

  // Footer
  const footSrc = src.footer && typeof src.footer === 'object' ? (src.footer as Record<string, unknown>) : {};
  const copyright = asText(footSrc.copyright, 160, '');
  if (!copyright) errors.push('Teks hak cipta footer wajib diisi.');
  const rawGroups = Array.isArray(footSrc.groups) ? footSrc.groups.slice(0, 6) : def.footer.groups;
  const groups = rawGroups.map((g, gIdx) => {
    const gObj = g && typeof g === 'object' ? (g as Record<string, unknown>) : {};
    const title = asText(gObj.title, 60, `Grup ${gIdx + 1}`);
    const rawLinks = Array.isArray(gObj.links) ? gObj.links.slice(0, 8) : [];
    const links = rawLinks.map((ln, lIdx) => {
      const lObj = ln && typeof ln === 'object' ? (ln as Record<string, unknown>) : {};
      const kindRaw = asText(lObj.kind, 16, 'modal');
      const kind: 'anchor' | 'external' | 'modal' =
        kindRaw === 'anchor' || kindRaw === 'external' || kindRaw === 'modal' ? kindRaw : 'modal';
      const label = asText(lObj.label, 60, '');
      const target = asText(lObj.target, 300, '');
      if (!label) errors.push(`Label tautan footer pada grup "${title}" wajib diisi.`);
      if (kind === 'external' && (!target || !isSafePublicUrl(target, true))) {
        errors.push(`URL tautan footer "${label || `#${lIdx + 1}`}" tidak valid.`);
      }
      if (kind === 'anchor' && (!target || !isSafePublicUrl(target, true))) {
        errors.push(`Target anchor footer "${label || `#${lIdx + 1}`}" tidak valid.`);
      }
      if (kind === 'modal' && !VALID_POLICY_KEYS.includes(target as PublicPolicyKey)) {
        errors.push(`Halaman kebijakan untuk tautan footer "${label || `#${lIdx + 1}`}" tidak dikenal.`);
      }
      return { id: asText(lObj.id, 40, `fl-${gIdx + 1}-${lIdx + 1}`), label: label || 'Tautan', kind, target };
    });
    return { id: asText(gObj.id, 40, `fg-${gIdx + 1}`), title, links };
  });

  // Policies
  const polSrc = src.policies && typeof src.policies === 'object' ? (src.policies as Record<string, unknown>) : {};
  const policies = {} as PublicContent['policies'];
  for (const key of VALID_POLICY_KEYS) {
    const pObj = polSrc[key] && typeof polSrc[key] === 'object' ? (polSrc[key] as Record<string, unknown>) : {};
    const title = asText(pObj.title, 120, def.policies[key].title);
    const body = asText(pObj.body, 5000, def.policies[key].body);
    if (!title || !body) {
      errors.push(`Judul dan isi halaman "${key}" wajib diisi.`);
    }
    policies[key] = { title: title || def.policies[key].title, body: body || def.policies[key].body };
  }

  const content: PublicContent = {
    identity: {
      appName: appName || def.identity.appName,
      tagline: asText(idSrc.tagline, 140, def.identity.tagline),
      logoUrl,
      logoAlt: asText(idSrc.logoAlt, 120, def.identity.logoAlt),
      metaTitle: metaTitle || def.identity.metaTitle,
      metaDescription: asText(idSrc.metaDescription, 320, def.identity.metaDescription),
      useCompanyNameFromSettings: Boolean(idSrc.useCompanyNameFromSettings),
    },
    navbar: {
      links: navLinks,
      loginLabel: loginLabel || def.navbar.loginLabel,
      registerLabel: registerLabel || def.navbar.registerLabel,
    },
    hero: {
      visible: heroSrc.visible !== false,
      headingPrefix: headingPrefix || def.hero.headingPrefix,
      typedWords: typedWordsRaw.length > 0 ? typedWordsRaw : def.hero.typedWords,
      headingMiddle: asText(heroSrc.headingMiddle, 60, def.hero.headingMiddle),
      headingHighlight: asText(heroSrc.headingHighlight, 60, def.hero.headingHighlight),
      subtitle: heroSubtitle || def.hero.subtitle,
      imageUrl: heroImageUrl,
      imageAlt: asText(heroSrc.imageAlt, 140, def.hero.imageAlt),
      primaryButton: sanitizeButton(heroSrc.primaryButton, def.hero.primaryButton, 'Hero Utama', errors),
      secondaryButton: sanitizeButton(heroSrc.secondaryButton, def.hero.secondaryButton, 'Hero Kedua', errors),
      tertiaryButton: sanitizeButton(heroSrc.tertiaryButton, def.hero.tertiaryButton, 'Hero Ketiga', errors),
      showStats: heroSrc.showStats !== false,
      statsLabels: {
        capital: asText(statsSrc.capital, 60, def.hero.statsLabels.capital),
        mitra: asText(statsSrc.mitra, 60, def.hero.statsLabels.mitra),
        targets: asText(statsSrc.targets, 60, def.hero.statsLabels.targets),
      },
    },
    sectionOrder,
    features: {
      visible: featVisible,
      title: featTitle || def.features.title,
      subtitle: asText(featSrc.subtitle, 280, ''),
      items: featItems,
    },
    howItWorks: {
      visible: howVisible,
      title: howTitle || def.howItWorks.title,
      subtitle: asText(howSrc.subtitle, 280, ''),
      steps,
    },
    liveFeed: {
      visible: feedSrc.visible !== false,
      title: asText(feedSrc.title, 120, def.liveFeed.title),
      refreshLabel: asText(feedSrc.refreshLabel, 40, def.liveFeed.refreshLabel),
      emptyText: asText(feedSrc.emptyText, 120, def.liveFeed.emptyText),
    },
    faq: {
      visible: faqVisible,
      title: faqTitle || def.faq.title,
      subtitle: asText(faqSrc.subtitle, 280, ''),
      items: faqItems,
    },
    contact: {
      visible: Boolean(contactSrc.visible),
      title: asText(contactSrc.title, 120, def.contact.title),
      subtitle: asText(contactSrc.subtitle, 280, ''),
      useCompanySettings: contactSrc.useCompanySettings !== false,
      email: contactEmail,
      phone: asText(contactSrc.phone, 50, ''),
      address: asText(contactSrc.address, 400, ''),
      website: contactWebsite,
      whatsapp: asText(contactSrc.whatsapp, 40, ''),
      note: asText(contactSrc.note, 300, ''),
    },
    cta: {
      visible: ctaVisible,
      title: ctaTitle || def.cta.title,
      subtitle: asText(ctaSrc.subtitle, 280, def.cta.subtitle),
      button: sanitizeButton(ctaSrc.button, def.cta.button, 'Banner CTA', errors),
      imageUrl: ctaImageUrl,
      imageAlt: asText(ctaSrc.imageAlt, 140, def.cta.imageAlt),
    },
    floatingCta: {
      visible: floatSrc.visible !== false,
      text: asText(floatSrc.text, 120, def.floatingCta.text),
      button: sanitizeButton(floatSrc.button, def.floatingCta.button, 'Tombol Melayang', errors),
    },
    footer: {
      description: asText(footSrc.description, 280, def.footer.description),
      copyright: copyright || def.footer.copyright,
      showBackToTop: footSrc.showBackToTop !== false,
      groups,
    },
    policies,
  };

  return { ok: errors.length === 0, content, errors };
}
