import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, 'dist');
const defaultSiteUrl = 'https://eazygst-invoice-genrate.vercel.app/';
const configured =
  process.env.SITE_URL ||
  process.env.VERCEL_PROJECT_PRODUCTION_URL ||
  process.env.VERCEL_URL ||
  defaultSiteUrl;

const url = new URL(configured.includes('://') ? configured : 'https://' + configured);
if (!['https:', 'http:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
  throw new Error('SITE_URL must be a public HTTP or HTTPS origin without a path.');
}

const preview = process.env.VERCEL_ENV === 'preview';
const pages = (await readdir(root)).filter((name) => name.endsWith('.html')).sort();
const todayIso = new Date().toISOString().slice(0, 10);
const sitemapEntries = [];

const pageMeta = {
  'index.html': { priority: '1.0', changefreq: 'weekly', section: null },
  'gst-invoice-guide.html': { priority: '0.9', changefreq: 'monthly', section: { name: 'Guides', url: 'index.html#guides' } },
  'gst-reporting-guide.html': { priority: '0.9', changefreq: 'monthly', section: { name: 'Guides', url: 'index.html#guides' } },
  'blog.html': { priority: '0.85', changefreq: 'weekly', section: null },
  'news.html': { priority: '0.85', changefreq: 'weekly', section: null },
  'repeat-customer-invoicing.html': { priority: '0.8', changefreq: 'monthly', section: { name: 'Blog', url: 'blog.html' } },
  'organise-product-catalog.html': { priority: '0.8', changefreq: 'monthly', section: { name: 'Blog', url: 'blog.html' } },
  'invoice-preview-product-note.html': { priority: '0.8', changefreq: 'monthly', section: { name: 'News', url: 'news.html' } },
  'billing-resource-library.html': { priority: '0.75', changefreq: 'monthly', section: { name: 'News', url: 'news.html' } },
  'privacy-policy.html': { priority: '0.4', changefreq: 'yearly', section: null },
  'terms-of-service.html': { priority: '0.4', changefreq: 'yearly', section: null },
};

await mkdir(output, { recursive: true });
for (const asset of ['assets', 'styles.css', 'site.js', 'llms.txt']) {
  await cp(path.join(root, asset), path.join(output, asset), { recursive: true });
}

for (const page of pages) {
  const canonical = new URL(page === 'index.html' ? '/' : page, url).href;
  const meta = pageMeta[page] || { priority: '0.7', changefreq: 'monthly', section: null };
  sitemapEntries.push({ canonical, ...meta });

  let html = await readFile(path.join(root, page), 'utf8');
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() || 'EazyGST Billing';
  const description = html.match(/<meta name="description" content="([^"]*)"/i)?.[1]?.trim() || '';
  const imageMatch = html.match(/<img src="(assets\/[^"]+\.(?:jpg|jpeg|png|webp))"/i);
  const image = imageMatch?.[1] || 'assets/billing-dashboard.jpg';
  const imageAlt =
    html.match(/<img src="assets\/[^"]+\.(?:jpg|jpeg|png|webp)"[^>]*alt="([^"]*)"/i)?.[1]?.trim() ||
    'EazyGST Billing GST invoicing software by Madhav Infotech';
  const imageUrl = new URL(image, url).href;

  // Strip any existing dynamic tags so build output stays clean and non-duplicated
  html = html.replace(/<meta name="robots"[^>]*>\s*/gi, '');

  const tags = [
    `<link rel="canonical" href="${canonical}">`,
    `<link rel="alternate" hreflang="en-IN" href="${canonical}">`,
    `<link rel="alternate" hreflang="x-default" href="${canonical}">`,
    preview
      ? '<meta name="robots" content="noindex, nofollow">'
      : '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">',
    '<meta name="author" content="Madhav Infotech">',
    '<meta name="publisher" content="Madhav Infotech">',
    '<meta name="geo.region" content="IN">',
    '<meta name="geo.placename" content="India">',
    '<meta name="theme-color" content="#174fc7">',
    `<meta property="og:url" content="${canonical}">`,
    '<meta property="og:site_name" content="EazyGST Billing">',
    '<meta property="og:locale" content="en_IN">',
    `<meta property="og:image" content="${imageUrl}">`,
    `<meta property="og:image:alt" content="${imageAlt.replace(/"/g, '&quot;')}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${title.replace(/"/g, '&quot;')}">`,
    ...(description ? [`<meta name="twitter:description" content="${description.replace(/"/g, '&quot;')}">`] : []),
    `<meta name="twitter:image" content="${imageUrl}">`,
  ];

  if (page !== 'index.html') {
    const items = [
      { '@type': 'ListItem', position: 1, name: 'Home', item: new URL('/', url).href },
    ];
    if (meta.section) {
      items.push({
        '@type': 'ListItem',
        position: 2,
        name: meta.section.name,
        item: new URL(meta.section.url, url).href,
      });
    }
    items.push({
      '@type': 'ListItem',
      position: items.length + 1,
      name: title.replace(/\s*\|\s*EazyGST.*$/i, '').trim(),
      item: canonical,
    });
    const breadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items,
    };
    tags.push(`<script type="application/ld+json">${JSON.stringify(breadcrumbLd)}</script>`);
  }

  html = html.replace(/"(assets\/[^"]+)"/g, (_, src) => `"${new URL(src, url).href}"`);
  html = html.replace(/__SITE_URL__/g, url.href);

  await writeFile(path.join(output, page), html.replace('</head>', `${tags.join('\n')}\n</head>`));
}

const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  sitemapEntries
    .map(
      (entry) =>
        `  <url><loc>${entry.canonical}</loc><lastmod>${todayIso}</lastmod><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`,
    )
    .join('\n') +
  '\n</urlset>\n';
await writeFile(path.join(output, 'sitemap.xml'), sitemap);

const robots = await readFile(path.join(root, 'robots.txt'), 'utf8');
const llmsUrl = new URL('llms.txt', url).href;
await writeFile(
  path.join(output, 'robots.txt'),
  `${robots.trimEnd()}\nSitemap: ${new URL('sitemap.xml', url).href}\n# LLM & AI Search Guide: ${llmsUrl}\n`,
);
