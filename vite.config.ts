import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import prerender from '@prerenderer/rollup-plugin';

// Resolve a project-root-relative path (package.json sets "type": "module",
// so __dirname is unavailable in this config file).
const rootPath = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Dev-only middleware: map extensionless landing URLs (/chatgpt-plus) to
// their directory index (chatgpt-plus/index.html). This mirrors production,
// where Cloudflare Pages serves dist/<route>/index.html for extensionless
// URLs. Without it, MPA mode 404s these URLs; with Vite's default SPA
// fallback they would wrongly render the root brand hub instead.
function landingPageIndexes(routes: string[]): Plugin {
  return {
    name: 'dev-landing-page-index',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const pathname = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/\/+$/, '');
        if (routes.includes(pathname.slice(1))) {
          req.url = `${pathname}/index.html`;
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
const prerenderRoutes = ['/claude-cleanup', '/', '/chatgpt-plus', '/claude-code', '/claude-max', '/faq', '/claude-ip'];

const routeToOutputPath = (route: string): string =>
  route === '/' ? 'index.html' : `${route.slice(1)}/index.html`;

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
          // All 6 templates mount React into an empty <div id="root"></div>;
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

// https://vitejs.dev/config/
export default defineConfig({
  // Multi-page app: one HTML template per landing page. Each template owns its
  // own <title>, canonical URL and JSON-LD so every topic ranks on a distinct
  // URL instead of a home-page anchor.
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
        claudeCleanup: rootPath('./claude-cleanup/index.html'),
        chatgptPlus: rootPath('./chatgpt-plus/index.html'),
        claudeCode: rootPath('./claude-code/index.html'),
        claudeMax: rootPath('./claude-max/index.html'),
        faq: rootPath('./faq/index.html'),
        claudeIp: rootPath('./claude-ip/index.html'),
      },
    },
  },
  plugins: [
    react(),
    landingPageIndexes(['claude-cleanup', 'chatgpt-plus', 'claude-code', 'claude-max', 'faq', 'claude-ip']),
    // Build-time prerendering (SEO): snapshot the fully rendered React DOM of
    // every landing page so crawlers see real content without JS. The plugin's
    // catch-all serves `<route>/index.html` for extensionless routes, and each
    // snapshot is written to dist/<route>/index.html — which matches how
    // Cloudflare Pages maps extensionless URLs to directory index files.
    prerender({
      routes: prerenderRoutes,
      renderer: '@prerenderer/renderer-puppeteer',
      rendererOptions: {
        // Dispatched from AppShell after the first React commit
        // (see src/shared/AppShell.tsx).
        renderAfterDocumentEvent: 'render-event',
      },
      postProcess: (renderedRoute) => {
        // Normalize any dev-server absolute URLs to the production domain.
        renderedRoute.html = renderedRoute.html
          .replace(/http:/g, 'https:')
          .replace(/(https:\/\/)?localhost:\d+/g, 'https://www.gutast.com');
        // Capture for prerenderSnapshotWriteback (see comment above).
        prerenderSnapshots.set(renderedRoute.route, renderedRoute.html);
      },
    }),
    // MUST stay after prerender(...): rendering happens in the prerender
    // plugin's generateBundle; this consumes the captured snapshots.
    prerenderSnapshotWriteback(),
  ],
});
