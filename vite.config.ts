import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import prerender from '@prerenderer/rollup-plugin';
import { ADS_CSS, renderInlineAdsHtml, renderRailAdsHtml } from './src/shared/adsContent';

// Resolve a project-root-relative path (package.json sets "type": "module",
// so __dirname is unavailable in this config file).
const rootPath = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Dev-only middleware: map extensionless landing URLs (/chatgpt-plus) to
// their flat template file (chatgpt-plus.html). This mirrors production,
// where Cloudflare Pages pretty-URLs serve dist/<route>.html for
// extensionless URLs (flat files respond 200 directly, unlike directory
// index files which the platform 308-redirects to the trailing-slash form).
// Without it, MPA mode 404s these URLs; with Vite's default SPA fallback
// they would wrongly render the root brand hub instead.
function landingPageIndexes(routes: string[]): Plugin {
  return {
    name: 'dev-landing-page-index',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const pathname = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/\/+$/, '');
        if (routes.includes(pathname.slice(1))) {
          req.url = `${pathname}.html`;
        }
        next();
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Prerender snapshot writeback — workaround for a Rollup 4 asset collision.
//
// @prerenderer/rollup-plugin re-emits each route's rendered HTML as
// `<route>/index.html`. In Rollup 4, `finalizeAdditionalAsset` silently
// DROPS the new source when an asset with that fileName already exists in
// the bundle (it only merges metadata). Landing pages always collide because
// rollupOptions.input already produced those files; only the root
// index.html survives because the plugin deletes it before re-emitting.
//
// Fix: capture each snapshot in the prerender `postProcess` hook, then — in
// a post-order generateBundle declared AFTER the prerender plugin, i.e.
// right after rendering finished — copy the snapshot source onto the
// existing bundle assets and assert every route made it through. A missing
// or empty snapshot now FAILS the build instead of silently shipping
// template shells to crawlers.
const prerenderSnapshots = new Map<string, string>();
const prerenderRoutes = ['/claude-cleanup', '/', '/chatgpt-plus', '/claude-code', '/antigravity', '/faq', '/claude-ip', '/codex-reset', '/codex-guide'];

const routeToOutputPath = (route: string): string =>
  route === '/' ? 'index.html' : `${route.slice(1)}.html`;

// Legacy directory-style bundle path the prerender plugin still re-emits
// for each route; deleted from the bundle so dist stays flat.
const legacyRouteIndexPath = (route: string): string =>
  route === '/' ? '' : `${route.slice(1)}/index.html`;

function prerenderSnapshotWriteback(): Plugin {
  return {
    name: 'prerender-snapshot-writeback',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const missing = prerenderRoutes.filter(r => !prerenderSnapshots.has(r));
        if (missing.length > 0) {
          throw new Error(
            `[prerender-snapshot-writeback] No rendered snapshot for: ${missing.join(', ')}. ` +
            'Did every route dispatch its "render-event" (see src/shared/AppShell.tsx)?',
          );
        }
        for (const route of prerenderRoutes) {
          const fileName = routeToOutputPath(route);
          const html = prerenderSnapshots.get(route)!;
          if (!html.trim()) {
            throw new Error(`[prerender-snapshot-writeback] Snapshot for ${route} is empty.`);
          }
          // All 5 templates mount React into an empty <div id="root"></div>;
          // once React renders, that exact string is gone. Finding it in the
          // snapshot means the app never mounted — a blank shell for crawlers.
          if (html.includes('<div id="root"></div>')) {
            throw new Error(
              `[prerender-snapshot-writeback] Snapshot for ${route} still has an empty #root — ` +
              'React never mounted during prerendering.',
            );
          }
          const entry = bundle[fileName];
          if (!entry || entry.type !== 'asset') {
            throw new Error(
              `[prerender-snapshot-writeback] Expected asset "${fileName}" in the bundle. ` +
              'Did rollupOptions.input or the prerender route list change?',
            );
          }
          // The prerender plugin re-emits snapshots under the legacy
          // directory path (<route>/index.html) regardless of the flat
          // input layout. Drop those leftovers so dist stays flat — a
          // deployed directory index would 308-redirect to the
          // trailing-slash URL and break canonical consistency.
          const stalePath = legacyRouteIndexPath(route);
          if (stalePath && stalePath !== fileName && bundle[stalePath]) {
            delete bundle[stalePath];
          }
          // Force the snapshot into the bundle asset. For landing pages this
          // replaces the template the prerender re-emit couldn't; for the
          // root route it is an idempotent rewrite of the same snapshot.
          entry.source = html;
          console.log(`[prerender] ${fileName} ← snapshot (${html.length} bytes)`);
        }
        prerenderSnapshots.clear();
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Cross-sell ad injection for the hand-written static pages.
//
// React landing pages get the Kiword cards from src/shared/SideRailAds.tsx,
// but public/blog/*.html is plain HTML copied verbatim into dist and never
// enters the bundle. Those pages carry two comment markers instead, and this
// plugin swaps them for markup built from the shared ad data
// (src/shared/adsContent.ts) once the bundle is on disk. Editing copy, links
// or logos therefore stays a one-file change for every page, React or static.
//
//   <!-- kiword-ads:rail -->   -> fixed overlay for the >=1280px side gutters
//   <!-- kiword-ads:inline --> -> in-flow block for the widths below 1280px
//
// The matching stylesheet is appended to <head> in the same pass.
// ---------------------------------------------------------------------------
const ADS_MARKER_RAIL = '<!-- kiword-ads:rail -->';
const ADS_MARKER_INLINE = '<!-- kiword-ads:inline -->';

function injectStaticAds(): Plugin {
  return {
    name: 'inject-static-ads',
    apply: 'build',
    closeBundle() {
      const blogDir = rootPath('./dist/blog');
      if (!existsSync(blogDir)) return;
      const injected: string[] = [];
      for (const file of readdirSync(blogDir)) {
        if (!file.endsWith('.html')) continue;
        const filePath = join(blogDir, file);
        const html = readFileSync(filePath, 'utf8');
        if (!html.includes(ADS_MARKER_RAIL) && !html.includes(ADS_MARKER_INLINE)) continue;
        writeFileSync(
          filePath,
          html
            .replace(ADS_MARKER_RAIL, renderRailAdsHtml())
            .replace(ADS_MARKER_INLINE, renderInlineAdsHtml())
            .replace('</head>', `<style>${ADS_CSS}</style>\n</head>`),
        );
        injected.push(file);
      }
      // A missing marker means the page silently ships without ads, which is
      // exactly the failure this plugin exists to prevent — fail loudly.
      if (injected.length === 0) {
        throw new Error(
          '[inject-static-ads] No static page under public/blog carried the ad ' +
          `markers (${ADS_MARKER_RAIL} / ${ADS_MARKER_INLINE}).`,
        );
      }
      console.log(`[ads] injected into ${injected.length} static page(s): ${injected.join(', ')}`);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  // Multi-page app: one FLAT HTML template per landing page (<route>.html).
  // Each template owns its own <title>, canonical URL and JSON-LD so every
  // topic ranks on a distinct URL instead of a home-page anchor. Flat files
  // matter for SEO: Cloudflare Pages serves dist/<route>.html at the
  // extensionless URL with a direct 200 (the canonical form), while
  // directory index files get 308-redirected to the trailing-slash form.
  //
  // MPA mode: disables Vite's SPA fallback, which would rewrite every
  // extensionless dev URL (/chatgpt-plus, /claude-code, /faq) to the ROOT
  // index.html — i.e. local dev would show the brand hub instead of the
  // landing page. The landingPageIndexes plugin below takes over routing.
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: {
        home: rootPath('./index.html'),
        claudeCleanup: rootPath('./claude-cleanup.html'),
        chatgptPlus: rootPath('./chatgpt-plus.html'),
        claudeCode: rootPath('./claude-code.html'),
        antigravity: rootPath('./antigravity.html'),
        faq: rootPath('./faq.html'),
        claudeIp: rootPath('./claude-ip.html'),
        codexReset: rootPath('./codex-reset.html'),
        codexGuide: rootPath('./codex-guide.html'),
      },
    },
  },
  plugins: [
    react(),
    landingPageIndexes(['claude-cleanup', 'chatgpt-plus', 'claude-code', 'antigravity', 'faq', 'claude-ip', 'codex-reset', 'codex-guide']),
    // Build-time prerendering (SEO): snapshot the fully rendered React DOM of
    // every landing page so crawlers see real content without JS. The plugin's
    // static server resolves extensionless routes via cleanUrls to the flat
    // dist/<route>.html files, and each snapshot is written back onto that
    // same flat asset (see prerenderSnapshotWriteback below).
    prerender({
      routes: prerenderRoutes,
      renderer: '@prerenderer/renderer-puppeteer',
      rendererOptions: {
        // Dispatched from AppShell after the first React commit
        // (see src/shared/AppShell.tsx).
        renderAfterDocumentEvent: 'render-event',
      },
      // Serve the codex-reset feed seed while prerendering. @prerenderer
      // registers its static-file middleware on the '*' path, and the
      // rollup plugin's pre-fallback hook DELETES every '*' route before
      // adding its own catch-all — so a public/ asset that is NOT in the
      // rollup bundle (like /data/codex-resets.json) is unreachable and
      // falls through to the SPA fallback (index.html), making the page's
      // build-time fetch() parse HTML and keep an empty snapshot. A
      // concrete-path route registered here survives that deletion (its
      // path is not '*'), so the seed resolves and the snapshot embeds the
      // real status/history instead of the empty state.
      server: {
        before: (server) => {
          const seed = readFileSync(rootPath('./public/data/codex-resets.json'), 'utf8');
          server.get('/data/codex-resets.json', (_req, res) => {
            res.type('application/json').send(seed);
          });
        },
      },
      // Map each extensionless route to its FLAT bundle key. Without this,
      // the plugin's built-in catch-all appends "/index.html" to every
      // extensionless URL (RollupPrerenderPlugin.js L71), finds no such
      // bundle entry in the flat layout, and falls back to serving the ROOT
      // template — which made every snapshot a copy of the home page. Called
      // AFTER that default resolution, so undo it: "/claude-code" arrives
      // here as "claude-code/index.html" and must become "claude-code.html".
      urlModifier: (url) => {
        // Root route: the default resolution yields "index.html" already.
        if (url === 'index.html') return url;
        // Undo the plugin's "<route>/index.html" rewrite for extensionless
        // URLs in the flat layout.
        if (url.endsWith('/index.html')) {
          return `${url.slice(0, -'/index.html'.length)}.html`;
        }
        // Leave real asset requests (JS/CSS/images, always dotted) alone.
        return url.includes('.') ? url : `${url}.html`;
      },
      postProcess: (renderedRoute) => {
        // Normalize any dev-server absolute URLs to the production domain.
        renderedRoute.html = renderedRoute.html
          .replace(/http:/g, 'https:')
          .replace(/(https:\/\/)?localhost:\d+/g, 'https://www.gutast.com');
        // Emit the snapshot to the FLAT bundle path. The plugin's default
        // is "<route>/index.html" (RollupPrerenderPlugin.js L110-115); a
        // deployed directory index would 308-redirect to the trailing-slash
        // URL and break canonical consistency.
        renderedRoute.outputPath = routeToOutputPath(renderedRoute.route);
        // Capture for prerenderSnapshotWriteback (see comment above).
        prerenderSnapshots.set(renderedRoute.route, renderedRoute.html);
      },
    }),
    // MUST stay after prerender(...): rendering happens in the prerender
    // plugin's generateBundle; this consumes the captured snapshots.
    prerenderSnapshotWriteback(),
    // Runs last, after the public dir has been copied into dist: expands the
    // ad markers of the hand-written static pages.
    injectStaticAds(),
  ],
});
