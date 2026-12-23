// FileShrink build: copies the static site to dist/ and generates the blog
// from Markdown files in blog-posts/. Run with `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const POSTS_DIR = path.join(ROOT, 'blog-posts');
const SITE = 'https://fileshrink.vercel.app';
const AUTHOR = 'Ameer Khan';
const PER_PAGE = 12;

// Files and folders that are never published
const SKIP = new Set(['.git', '.github', 'node_modules', 'dist', 'scripts', 'blog-posts',
  'package.json', 'package-lock.json', '.gitignore', '.vercelignore', 'vercel.json',
  'README.md', 'WEBSITE.md', 'keyword-map.md', 'common-rules.txt', 'common-rules-2.txt', 'prompt.txt', 'prompt.txt ']);

// ---------- helpers ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const write = (p, c) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); };

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    if (src === ROOT && SKIP.has(name)) continue;
    const s = path.join(src, name), d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

// Tiny front-matter parser: "key: value" lines between --- markers; tags: [a, b] or a, b
function parse(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${path.basename(file)}: missing the --- details block at the top`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const k = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (!k) continue;
    let v = k[2].trim().replace(/^["']|["']$/g, '');
    if (k[1] === 'tags') v = v.replace(/^\[|\]$/g, '').split(',').map((t) => t.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    meta[k[1]] = v;
  }
  return { meta, body: m[2] };
}

// ---------- 1. copy site ----------
fs.rmSync(DIST, { recursive: true, force: true });
copyDir(ROOT, DIST);

// ---------- 2. read posts ----------
const today = new Date().toISOString().slice(0, 10);
const errors = [];
const posts = [];
for (const f of (fs.existsSync(POSTS_DIR) ? fs.readdirSync(POSTS_DIR) : []).sort()) {
  if (!f.endsWith('.md') || f.startsWith('_') || f.toUpperCase() === 'README.MD') continue;
  try {
    const { meta, body } = parse(path.join(POSTS_DIR, f));
    if (String(meta.draft).toLowerCase() === 'true') continue;
    for (const req of ['title', 'description', 'date']) if (!meta[req]) throw new Error(`${f}: "${req}" is missing`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) throw new Error(`${f}: date must look like 2026-12-14`);
    if (meta.date > today) continue; // scheduled for later
    const slug = slugify(meta.slug || f.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, ''));
    const words = body.split(/\s+/).filter(Boolean).length;
    posts.push({ ...meta, slug, body, words, minutes: Math.max(1, Math.round(words / 200)), tags: meta.tags || [],
      url: `/blog/${slug}/`, image: meta.image || '/assets/images/fileshrink-og.jpg', image_alt: meta.image_alt || meta.title });
  } catch (e) { errors.push(e.message); }
}
if (errors.length) { console.error('\nBlog errors:\n - ' + errors.join('\n - ') + '\n'); process.exit(1); }
const seen = new Set();
for (const p of posts) { if (seen.has(p.slug)) { console.error(`Two posts use the same slug: ${p.slug}`); process.exit(1); } seen.add(p.slug); }
posts.sort((a, b) => (b.date + b.slug).localeCompare(a.date + a.slug));

// ---------- 3. shared page parts from the live About page ----------
const tpl = fs.readFileSync(path.join(DIST, 'about/index.html'), 'utf8');
const header = tpl.match(/<header class="site-header"[\s\S]*?<\/header>/)[0].replace(/ active"/g, '"').replace(/ aria-current="page"/g, '');
const footer = tpl.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)[0];
const tail = tpl.slice(tpl.indexOf('</footer>') + '</footer>'.length);

function page({ title, desc, url, image, imageAlt, type = 'website', jsonld, body, extraHead = '' }) {
  const abs = SITE + url, img = image.startsWith('http') ? image : SITE + image;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${abs}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">
  <meta name="theme-color" content="#2563eb">
  <link rel="alternate" type="application/rss+xml" title="FileShrink Blog" href="${SITE}/blog/feed.xml">
  <meta property="og:type" content="${type}">
  <meta property="og:url" content="${abs}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:site_name" content="FileShrink">
  <meta property="og:locale" content="en_US">
  <meta property="og:image" content="${img}">
  <meta property="og:image:alt" content="${esc(imageAlt || title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${img}">
${extraHead}  <link rel="stylesheet" href="/css/style.css">
  <script type="application/ld+json">
${JSON.stringify(jsonld, null, 2)}
  </script>
</head>
<body>
  ${header.replace('<a href="/blog/" class="nav-link nav-link-plain">', '<a href="/blog/" class="nav-link nav-link-plain active" aria-current="page">')}

  <main class="main-content">
    <div class="container">
${body}
    </div>
  </main>

  ${footer}${tail}`;
}

const card = (p) => `        <article class="blog-card">
          <a href="${p.url}" class="blog-card-img" tabindex="-1" aria-hidden="true"><img src="${p.image}" alt="" width="1200" height="630" loading="lazy" decoding="async"></a>
          <div class="blog-card-body">
            <p class="blog-meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read</p>
            <h2 class="blog-card-title"><a href="${p.url}">${esc(p.title)}</a></h2>
            <p class="blog-card-desc">${esc(p.description)}</p>
          </div>
        </article>`;

const crumbs = (items) => `      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <ol>
${items.map(([n, u], i) => i === items.length - 1 ? `          <li><span aria-current="page">${esc(n)}</span></li>` : `          <li><a href="${u}">${esc(n)}</a></li>`).join('\n')}
        </ol>
      </nav>`;
const crumbLd = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });

// ---------- 4. post pages ----------
marked.setOptions({ gfm: true });
for (const p of posts) {
  let html = marked.parse(p.body);
  const toc = [];
  html = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => {
    const plain = t.replace(/<[^>]+>/g, ''); const id = slugify(plain) || `section-${toc.length + 1}`;
    toc.push([id, plain]); return `<h2 id="${id}">${t}</h2>`;
  });
  html = html.replace(/<img /g, '<img loading="lazy" decoding="async" ')
    .replace(/<a href="(https?:\/\/(?!fileshrink\.vercel\.app)[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener"')
    .replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');
  const tocHtml = toc.length >= 3 ? `
        <nav class="blog-toc" aria-label="On this page">
          <p class="blog-toc-title">On this page</p>
          <ol>${toc.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ol>
        </nav>` : '';
  const toolLink = p.tool ? `
        <aside class="blog-cta">
          <div>
            <p class="blog-cta-title">${esc(p.tool_name || 'Try the free tool')}</p>
            <p class="blog-cta-text">Free, no signup, and your file never leaves your device.</p>
          </div>
          <a class="btn btn-primary" href="${p.tool}">Open the tool <span aria-hidden="true">→</span></a>
        </aside>` : '';
  const others = posts.filter((o) => o !== p).sort((a, b) => (b.tags.filter((t) => p.tags.includes(t)).length - a.tags.filter((t) => p.tags.includes(t)).length) || b.date.localeCompare(a.date)).slice(0, 3);
  const shareUrl = encodeURIComponent(SITE + p.url), shareText = encodeURIComponent(p.title);
  const items = [['Home', '/'], ['Blog', '/blog/'], [p.breadcrumb || p.title, p.url]];
  // FAQ schema from a 'Frequently asked questions' / 'FAQ' H2 with H3 questions
  const faq = [];
  const faqBlock = html.match(/<h2[^>]*>\s*(?:Frequently asked questions|FAQs?)\s*<\/h2>([\s\S]*?)(?=<h2|$)/i);
  if (faqBlock) {
    const re = /<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3|$)/g; let m;
    while ((m = re.exec(faqBlock[1]))) {
      const q = m[1].replace(/<[^>]+>/g, '').trim(), a = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (q && a) faq.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } });
    }
  }
  const body = `${crumbs(items)}

      <article class="blog-post">
        <header class="blog-post-header">
          <p class="blog-meta">By <a href="/about/">${AUTHOR}</a> · <time datetime="${p.date}">${fmtDate(p.date)}</time>${p.updated ? ` · Updated <time datetime="${p.updated}">${fmtDate(p.updated)}</time>` : ''} · ${p.minutes} min read</p>
          <h1>${esc(p.title)}</h1>
          <p class="blog-lead">${esc(p.description)}</p>
        </header>
        <figure class="blog-hero"><img src="${p.image}" alt="${esc(p.image_alt)}" width="1200" height="630" decoding="async"></figure>
${tocHtml}
        <div class="prose">
${html}
        </div>
${toolLink}
        <div class="blog-share">
          <span>Share:</span>
          <a href="https://wa.me/?text=${shareText}%20${shareUrl}" target="_blank" rel="noopener">WhatsApp</a>
          <a href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl}" target="_blank" rel="noopener">Facebook</a>
          <a href="https://twitter.com/intent/tweet?url=${shareUrl}&amp;text=${shareText}" target="_blank" rel="noopener">X</a>
        </div>
        <div class="blog-author">
          <p><strong>Written by ${AUTHOR}</strong>, who builds and runs FileShrink. <a href="/about/">More about FileShrink</a> · <a href="/contact/">Suggest a topic</a></p>
        </div>
      </article>
${others.length ? `
      <section class="blog-related" aria-labelledby="moreReading">
        <h2 id="moreReading">Keep reading</h2>
        <div class="blog-grid">
${others.map(card).join('\n')}
        </div>
      </section>` : ''}`;
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'BlogPosting', '@id': SITE + p.url + '#article', headline: p.title, description: p.description,
      image: SITE + p.image, ...(p.seo_title ? { alternativeHeadline: p.seo_title } : {}), datePublished: p.date, dateModified: p.updated || p.date, inLanguage: 'en',
      author: { '@type': 'Person', name: AUTHOR, url: SITE + '/about/' },
      publisher: { '@type': 'Organization', name: 'FileShrink', logo: { '@type': 'ImageObject', url: SITE + '/assets/images/logo-512.png' } },
      mainEntityOfPage: SITE + p.url, keywords: [p.keyword, ...p.tags].filter(Boolean).join(', '), wordCount: p.words },
    crumbLd(items), ...(faq.length ? [{ '@type': 'FAQPage', mainEntity: faq }] : [])] };
  const seoTitle = p.seo_title || (`${p.title} | FileShrink Blog`.length <= 65 ? `${p.title} | FileShrink Blog` : p.title);
  write(path.join(DIST, 'blog', p.slug, 'index.html'), page({ title: seoTitle,
    desc: p.description, url: p.url, image: p.image, imageAlt: p.image_alt, type: 'article', jsonld, body,
    extraHead: `  <meta property="article:published_time" content="${p.date}">\n  <meta property="article:author" content="${AUTHOR}">\n` }));
}

// ---------- 5. blog index (paginated) ----------
const pages = Math.max(1, Math.ceil(posts.length / PER_PAGE));
for (let i = 1; i <= pages; i++) {
  const slice = posts.slice((i - 1) * PER_PAGE, i * PER_PAGE);
  const url = i === 1 ? '/blog/' : `/blog/page/${i}/`;
  const items = i === 1 ? [['Home', '/'], ['Blog', '/blog/']] : [['Home', '/'], ['Blog', '/blog/'], [`Page ${i}`, url]];
  const nav = pages > 1 ? `
      <nav class="blog-pagination" aria-label="Blog pages">
        ${i > 1 ? `<a href="${i === 2 ? '/blog/' : `/blog/page/${i - 1}/`}">← Newer posts</a>` : '<span></span>'}
        <span>Page ${i} of ${pages}</span>
        ${i < pages ? `<a href="/blog/page/${i + 1}/">Older posts →</a>` : '<span></span>'}
      </nav>` : '';
  const body = `${crumbs(items)}

      <header class="page-intro">
        <h1>FileShrink Blog${i > 1 ? ` (Page ${i})` : ''}</h1>
        <p class="page-subtitle">Simple guides for online forms, photos, PDFs, studies and everyday paperwork. New posts regularly.</p>
      </header>
${slice.length ? `
      <div class="blog-grid">
${slice.map(card).join('\n')}
      </div>` : `
      <p class="blog-empty">The first posts are on their way. Check back soon!</p>`}
${nav}`;
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Blog', '@id': SITE + '/blog/#blog', name: 'FileShrink Blog', url: SITE + url, description: 'Guides for online forms, photos, PDFs and everyday paperwork.',
      publisher: { '@type': 'Organization', name: 'FileShrink' },
      blogPost: slice.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: SITE + p.url, datePublished: p.date })) },
    crumbLd(items)] };
  write(path.join(DIST, url, 'index.html'), page({ title: i === 1 ? 'FileShrink Blog - Guides for Forms, Photos and PDFs' : `FileShrink Blog - Page ${i}`,
    desc: 'Easy, practical guides on compressing photos and PDFs for online forms, student calculators, documents and everyday file problems.',
    url, image: '/assets/images/fileshrink-og.jpg', jsonld, body }));
}

// ---------- 6. RSS feed ----------
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>FileShrink Blog</title>
  <link>${SITE}/blog/</link>
  <atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>
  <description>Guides for online forms, photos, PDFs and everyday paperwork.</description>
  <language>en</language>
${posts.slice(0, 30).map((p) => `  <item>
    <title>${esc(p.title)}</title>
    <link>${SITE}${p.url}</link>
    <guid>${SITE}${p.url}</guid>
    <pubDate>${new Date(p.date + 'T06:00:00Z').toUTCString()}</pubDate>
    <description>${esc(p.description)}</description>
  </item>`).join('\n')}
</channel>
</rss>
`;
write(path.join(DIST, 'blog', 'feed.xml'), rss);

// ---------- 7. sitemap ----------
const smPath = path.join(DIST, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8');
const blogUrls = [{ loc: '/blog/', lastmod: posts[0]?.date || today, pr: '0.7' }, ...posts.map((p) => ({ loc: p.url, lastmod: p.updated || p.date, pr: '0.6' }))];
sm = sm.replace('</urlset>', blogUrls.map((u) => `  <url>\n    <loc>${SITE}${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${u.pr}</priority>\n  </url>\n`).join('') + '</urlset>');
fs.writeFileSync(smPath, sm);

// ---------- 7b. link tool pages back to their guides ----------
const byTool = {};
for (const p of posts) if (p.tool && /^\/[a-z0-9-]+\/$/.test(p.tool)) (byTool[p.tool] ||= []).push(p);
for (const [tool, list] of Object.entries(byTool)) {
  const file = path.join(DIST, tool, 'index.html');
  if (!fs.existsSync(file)) continue;
  let h = fs.readFileSync(file, 'utf8');
  const block = `<div class="tool-guides">
          <p class="tool-guides-title">Read the guide</p>
          <ul>${list.slice(0, 3).map((p) => `<li><a href="${p.url}">${esc(p.title)}</a></li>`).join('')}</ul>
        </div>
        `;
  if (h.includes('<p class="seo-related">')) h = h.replace('<p class="seo-related">', block + '<p class="seo-related">');
  else continue;
  fs.writeFileSync(file, h);
}

// ---------- 8. latest posts on the homepage ----------
const homePath = path.join(DIST, 'index.html');
let home = fs.readFileSync(homePath, 'utf8');
const latest = posts.slice(0, 3);
home = home.replace(/<!-- LATEST_POSTS_START -->[\s\S]*?<!-- LATEST_POSTS_END -->/, latest.length ? `<!-- LATEST_POSTS_START -->
      <section class="info-section home-blog" aria-labelledby="homeBlogHeading">
        <div class="home-blog-head">
          <h2 id="homeBlogHeading">Latest from the Blog</h2>
          <a href="/blog/">See all posts <span aria-hidden="true">→</span></a>
        </div>
        <div class="blog-grid">
${latest.map(card).join('\n').replace(/<h2 class="blog-card-title">/g, '<h3 class="blog-card-title">').replace(/<\/a><\/h2>/g, '</a></h3>')}
        </div>
      </section>
      <!-- LATEST_POSTS_END -->` : '');
fs.writeFileSync(homePath, home);

console.log(`Built site into dist/ with ${posts.length} blog post(s).`);
