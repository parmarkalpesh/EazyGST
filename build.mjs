import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, 'dist');
const configured = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
if (!configured) throw new Error('Set SITE_URL to the public website origin before building.');
const url = new URL(configured.includes('://') ? configured : 'https://' + configured);
if (!['https:', 'http:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
  throw new Error('SITE_URL must be a public HTTP or HTTPS origin without a path.');
}
const preview = process.env.VERCEL_ENV === 'preview';
const pages = (await readdir(root)).filter(name => name.endsWith('.html')).sort();
const locations = [];
await mkdir(output, { recursive: true });
for (const asset of ['assets', 'styles.css', 'site.js']) {
  await cp(path.join(root, asset), path.join(output, asset), { recursive: true });
}
for (const page of pages) {
  const canonical = new URL(page === 'index.html' ? '/' : page, url).href;
  locations.push(canonical);
  let html = await readFile(path.join(root, page), 'utf8');
  const image = html.match(/<img src="(assets\/[^"]+\.jpg)"/)?.[1] || 'assets/billing-dashboard.jpg';
  const tags = [
    '<link rel="canonical" href="' + canonical + '">',
    '<meta property="og:url" content="' + canonical + '">',
    '<meta property="og:image" content="' + new URL(image, url).href + '">',
    '<meta name="twitter:card" content="summary_large_image">'
  ];
  if (preview) {
    html = html.replace(/<meta name="robots"[^>]*>/g, '');
    tags.push('<meta name="robots" content="noindex">');
  }
  html = html.replace(/"image":"(assets\/[^"]+)"/g, (_, src) => '"image":"' + new URL(src, url).href + '"');
  await writeFile(path.join(output, page), html.replace('</head>', tags.join('\n') + '\n</head>'));
}
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + locations.map(location => '  <url><loc>' + location + '</loc></url>').join('\n') + '\n</urlset>\n';
await writeFile(path.join(output, 'sitemap.xml'), sitemap);
const robots = await readFile(path.join(root, 'robots.txt'), 'utf8');
await writeFile(path.join(output, 'robots.txt'), robots.trimEnd() + '\nSitemap: ' + new URL('sitemap.xml', url).href + '\n');
