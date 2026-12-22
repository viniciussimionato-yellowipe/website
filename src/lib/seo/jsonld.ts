import { absoluteUrl, site } from '@/config/site';
import { publishedModels, publishedServices } from '@/content';
import type { FaqItem } from '@/content/schema';
import type { Locale } from '@/lib/i18n/locales';
import { localeConfig, localize } from '@/lib/i18n/locales';
import { pathFor } from '@/lib/routing';

/**
 * Dados estruturados (schema.org) em JSON-LD. Regras:
 * - os factos vêm de config/site.ts, nunca escritos à mão aqui;
 * - só marcar o que está visível na página;
 * - FAQPage é permitido, mas o Google já não mostra resultados ricos de FAQ para este tipo de site.
 */
type JsonLd = Record<string, unknown>;

const ORG_ID = () => absoluteUrl('/#organization');

const isPending = (v: string | null | undefined): boolean => !v || v.startsWith('[');
const LANGUAGES = { PT: 'Portuguese', BR: 'Portuguese', US: 'English' } as const;
const COUNTRIES = { PT: 'Portugal', BR: 'Brazil', US: 'United States' } as const;

/** Contactos comerciais por mercado; os pendentes ([…]) ficam de fora. */
function contactPoints(): JsonLd[] {
  return site.markets.flatMap((market) => {
    const { phone, email } = site.contacts[market];
    if (isPending(phone) && isPending(email)) return [];
    return [
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        ...(isPending(phone) ? {} : { telephone: phone }),
        ...(isPending(email) ? {} : { email }),
        areaServed: market,
        availableLanguage: LANGUAGES[market],
      },
    ];
  });
}

/** Moradas por mercado, só as confirmadas. */
function addresses(): JsonLd[] {
  return site.markets
    .filter((m) => !isPending(site.contacts[m].address))
    .map((m) => ({
      '@type': 'PostalAddress',
      streetAddress: site.contacts[m].address,
      addressCountry: m,
    }));
}

/** Modelos e serviços publicados no idioma, com o URL da página de cada um. */
function offerCatalog(locale: Locale): JsonLd | null {
  const offer = (name: string, path: string | null) =>
    path
      ? { '@type': 'Offer', itemOffered: { '@type': 'Service', name, url: absoluteUrl(path) } }
      : null;
  const items = [
    ...publishedModels(locale).map((m) =>
      // O nome do modelo ("Contrate") só faz sentido no site; a palavra-chave diz o que é.
      offer(localize(m.keyword, locale), pathFor(locale, { kind: 'model', id: m.id })),
    ),
    ...publishedServices(locale).map((s) =>
      offer(localize(s.name, locale), pathFor(locale, { kind: 'service', id: s.id })),
    ),
  ].filter((x) => x !== null);
  if (items.length === 0) return null;
  return { '@type': 'OfferCatalog', name: site.name, itemListElement: items };
}

/**
 * Entidade da empresa, a mesma em todas as páginas (@id fixo). Ajuda os motores de
 * pesquisa e os assistentes de IA a ligar o site, o LinkedIn e o que a empresa faz.
 * Campos pendentes em config/site.ts ficam de fora até serem confirmados.
 */
export function organizationLd(locale: Locale): JsonLd {
  const contacts = contactPoints();
  const address = addresses();
  const catalog = offerCatalog(locale);
  const tagline = localize(site.tagline, locale);
  const sameAs = Object.values(site.social).filter((url) => !isPending(url));
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID(),
    name: site.name,
    ...(isPending(site.legalName) ? {} : { legalName: site.legalName }),
    url: absoluteUrl('/'),
    logo: { '@type': 'ImageObject', url: absoluteUrl(site.logo) },
    slogan: tagline,
    description: tagline,
    ...(sameAs.length ? { sameAs } : {}),
    areaServed: site.markets.map((m) => ({ '@type': 'Country', name: COUNTRIES[m] })),
    knowsLanguage: ['pt-PT', 'pt-BR', 'en'],
    ...(catalog
      ? {
          hasOfferCatalog: catalog,
          knowsAbout: (catalog.itemListElement as { itemOffered: { name: string } }[]).map(
            (o) => o.itemOffered.name,
          ),
        }
      : {}),
    ...(address.length ? { address: address.length === 1 ? address[0] : address } : {}),
    ...(contacts.length ? { contactPoint: contacts } : {}),
    ...(site.foundingYear ? { foundingDate: String(site.foundingYear) } : {}),
  };
}

export function websiteLd(locale: Locale): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': absoluteUrl(`/${locale}/#website`),
    url: absoluteUrl(`/${locale}/`),
    name: site.name,
    inLanguage: localeConfig[locale].hreflang,
    publisher: { '@id': ORG_ID() },
  };
}

export function breadcrumbLd(items: { name: string; url: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function serviceLd(args: {
  name: string;
  description: string;
  url: string;
  locale: Locale;
}): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: args.name,
    description: args.description,
    url: args.url,
    inLanguage: localeConfig[args.locale].hreflang,
    provider: { '@id': ORG_ID() },
    areaServed: ['PT', 'BR', 'US'],
  };
}

export function faqLd(items: { q: string; a: string }[]): JsonLd | null {
  const qa = items.filter((f) => f.q && f.a);
  if (qa.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: qa.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

/** Pares pergunta/resposta de conteúdo localizado, só os que existem no idioma. */
export function localizeFaq(items: FaqItem[], locale: Locale): { q: string; a: string }[] {
  return items
    .map((f) => ({ q: f.q[locale], a: f.a[locale] }))
    .filter((f): f is { q: string; a: string } => Boolean(f.q && f.a));
}

/** Serializa para <script type="application/ld+json"> sem permitir fechar a tag. */
export function serializeJsonLd(data: JsonLd | JsonLd[]): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
