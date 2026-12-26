import { readFileSync } from "node:fs";
import { join } from "node:path";

import { defineConfig } from "vitepress";
import {
  groupIconMdPlugin,
  groupIconVitePlugin,
} from "vitepress-plugin-group-icons";
import llmstxtPlugin from "vitepress-plugin-llms";
import { tabsMarkdownPlugin } from "vitepress-plugin-tabs";
import { generateSidebar } from "vitepress-sidebar";

import { tablesPlugin } from "./tables.ts";

export const redirects = [
  // CLI moved
  ["/essentials/cli.html", "/cli/intro.html"],
  // OpenAPI moved
  ["/openapi.html", "/openapi/intro.html"],
  // renamed
  ["/validation/naming-conventions.html", "/validation/type-names.html"],
  // validation split into general, backend and frontend sections
  ["/validation/params.html", "/backend/validation/params.html"],
  ["/validation/payload.html", "/backend/validation/payload.html"],
  ["/validation/response.html", "/backend/validation/response.html"],
  [
    "/validation/skip-validation.html",
    "/backend/validation/skip-validation.html",
  ],
  [
    "/validation/error-handling.html",
    "/backend/validation/error-handling.html",
  ],
  // sidecars are added with kosmo folder
  ["/cli/sidecar.html", "/cli/folder.html"],
  // fetch utilities moved to routing utilities
  ["/fetch/utilities.html", "/routing/utilities.html"],

  ["/frontend/data-preload.html", "/frontend/data-loaders.html"],
  // link-navigation renamed to navigation
  ["/frontend/link-navigation.html", "/frontend/navigation.html"],
];

/*
  Facts about a page's source the theme needs before render:
  whether the markdown carries its own h1, and a reading-time estimate.
  Fenced code is skipped for both - a `# comment` in a shell block is not a heading,
  and code reads at a different pace than prose.
* */
const sourceFacts = (file: string) => {
  let source = "";

  try {
    source = readFileSync(file, "utf8");
  } catch {
    return { hasH1: false, minutes: 0 };
  }

  const body = source.replace(/^---\n[\s\S]*?\n---\n/, "");
  const prose: string[] = [];
  let fence = "";

  for (const line of body.split("\n")) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);

    if (marker) {
      if (!fence) {
        fence = marker[1];
      } else if (
        marker[1].startsWith(fence[0]) &&
        marker[1].length >= fence.length
      ) {
        fence = "";
      }
      continue;
    }

    if (!fence) {
      prose.push(line);
    }
  }

  const text = prose.join("\n");
  const words = text
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    hasH1: /^#\s+\S/m.test(text),
    minutes: Math.max(1, Math.round(words / 220)),
  };
};

// the URL a page is published at, to match a redirect key against
const pageUrl = (relativePath: string) => {
  return `/${relativePath.replace(/\.md$/, ".html")}`;
};

const blogSidebarItems = (dir: string, opts = {}) => {
  const items = generateSidebar({
    documentRootPath: "/",
    scanStartPath: `blog/${dir}`,
    useTitleFromFrontmatter: true,
    frontmatterTitleFieldName: "title",
    sortMenusByFrontmatterDate: true,
    sortMenusOrderByDescending: true,
    ...opts,
  });
  return Array.isArray(items)
    ? items.map((item) => ({
        ...item,
        link: item.link ? `/blog/${dir}/${item.link}` : item.link,
      }))
    : [];
};

export default defineConfig({
  lang: "en-US",
  title: "KosmoJS",

  lastUpdated: true,

  // dark by default; the toggle still switches the whole site, code blocks included
  appearance: "dark",

  // Force .html on all URLs
  cleanUrls: false,

  // exclude partials
  srcExclude: ["parts/**"],

  transformHead({ pageData }) {
    if (pageData.relativePath === "index.md") {
      return [
        [
          "script",
          { type: "application/ld+json" },
          JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "KosmoJS",
            url: "https://kosmojs.dev",
            logo: "https://kosmojs.dev/kosmo-logo.png",
          }),
        ],
      ];
    }
    return [];
  },

  transformPageData(pageData, { siteConfig }) {
    pageData.frontmatter.head ??= [];

    const facts = sourceFacts(join(siteConfig.srcDir, pageData.relativePath));

    pageData.frontmatter.kxHasH1 = facts.hasH1;
    pageData.frontmatter.kxMinutes = facts.minutes;

    const url = pageUrl(pageData.relativePath);
    const redirect = redirects.find(([old]) => old === url);

    // mark .html URLs as canonical - for a redirect stub that is the target,
    // otherwise the retired URL competes with the page it points at
    pageData.frontmatter.head.push([
      "link",
      {
        rel: "canonical",
        href: `https://kosmojs.dev${redirect ? redirect[1] : url}`,
      },
    ]);

    if (redirect) {
      pageData.frontmatter.head.push(
        ["meta", { "http-equiv": "refresh", content: `0; url=${redirect[1]}` }],
        ["meta", { name: "robots", content: "noindex" }],
      );
    }
  },

  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    [
      "link",
      {
        rel: "icon",
        type: "image/png",
        sizes: "96x96",
        href: "/favicon-96.png",
      },
    ],
    [
      "link",
      {
        rel: "icon",
        type: "image/x-icon",
        href: "/favicon.ico",
        sizes: "48x48",
      },
    ],
    [
      "link",
      {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: "/apple-touch-icon.png",
      },
    ],
    ["link", { rel: "manifest", href: "/site.webmanifest" }],
    ["meta", { name: "theme-color", content: "#1c1e26" }],
    [
      "script",
      {
        defer: "true",
        src: "https://cloud.umami.is/script.js",
        "data-website-id": "e1b463f8-11fa-49ec-a4af-d88f9bef6c05",
      },
    ],
    [
      "script",
      {
        defer: "true",
        src: "https://context7.com/widget.js",
        "data-library": "/llmstxt/kosmojs_dev_llms-full_txt",
      },
    ],
  ],

  sitemap: {
    hostname: "https://kosmojs.dev",
    lastmodDateOnly: true,
  },

  vite: {
    plugins: [
      llmstxtPlugin({
        // redirect stubs carry no content, and parts/ holds include partials -
        // keep both out of the generated artifacts
        ignoreFiles: [
          "parts/**",
          ...redirects.map(([from]) => {
            return from.replace(/^\//, "").replace(/\.html$/, ".md");
          }),
        ],
      }) as never,
      groupIconVitePlugin() as never,
    ],
  },

  markdown: {
    config(md) {
      md.use(groupIconMdPlugin);
      md.use(tabsMarkdownPlugin);
      md.use(tablesPlugin);
    },
    theme: {
      light: "catppuccin-latte",
      dark: "catppuccin-mocha",
    },
  },

  themeConfig: {
    search: {
      provider: "local",
    },
    editLink: {
      pattern: "https://github.com/kosmojs/kosmo/edit/main/docs/:path",
      text: "Edit this page on GitHub",
    },
    nav: [
      {
        text: "About",
        link: "/about",
        activeMatch: "^/about",
      },
      {
        text: "Features",
        link: "/features",
        activeMatch: "^/features",
      },
      {
        text: "Quick Start",
        link: "/start",
        activeMatch: "^/start",
      },
      {
        text: "Tutorial",
        link: "/tutorial",
        activeMatch: "^/tutorial",
      },
      {
        text: "CLI",
        link: "/cli/intro",
        activeMatch: "^/cli/",
      },
      {
        text: "Blog",
        link: "/blog",
        activeMatch: "^/blog/",
      },
    ],

    sidebar: {
      "/": [
        {
          text: "Essentials",
          collapsed: false,
          items: [
            {
              text: "Project Structure",
              link: "/essentials/project-structure",
            },
            {
              text: "Configuration",
              docFooterText: "kosmo.config.ts",
              link: "/essentials/config",
            },
            {
              text: "Env Files",
              docFooterText: "Env Files",
              link: "/essentials/env-files",
            },
            {
              text: "Framework Support",
              docFooterText: "Framework Support Matrix",
              link: "/essentials/frameworks",
            },
            {
              text: "Migration Tips",
              docFooterText: "Migration Tips",
              link: "/essentials/migration-tips",
            },
            {
              text: "Why HTTP",
              docFooterText: "Why HTTP",
              link: "/essentials/why-http",
            },
            {
              text: "Why Codegen",
              docFooterText: "Why Codegen",
              link: "/essentials/why-codegen",
            },
          ],
        },
        {
          text: "CLI",
          collapsed: false,
          items: [
            {
              text: "Overview",
              docFooterText: "CLI",
              link: "/cli/intro",
            },
            {
              text: "create kosmo",
              docFooterText: "create kosmo",
              link: "/cli/create",
            },
            {
              text: "kosmo folder",
              docFooterText: "kosmo folder",
              link: "/cli/folder",
            },
            {
              text: "kosmo serve",
              docFooterText: "kosmo serve",
              link: "/cli/serve",
            },
            {
              text: "kosmo preview",
              docFooterText: "kosmo preview",
              link: "/cli/preview",
            },
            {
              text: "kosmo build",
              docFooterText: "kosmo build",
              link: "/cli/build",
            },
            {
              text: "kosmo typecheck",
              docFooterText: "kosmo typecheck",
              link: "/cli/typecheck",
            },
          ],
        },
        {
          text: "Routing",
          collapsed: false,
          items: [
            {
              text: "Overview",
              docFooterText: "Directory-Based Routing",
              link: "/routing/intro",
            },
            {
              text: "Rationale",
              link: "/routing/rationale",
            },
            {
              text: "Parameters",
              link: "/routing/params",
            },
            {
              text: "URL Utilities",
              docFooterText: "Routing - URL Utilities",
              link: "/routing/utilities",
            },
          ],
        },
        {
          text: "Backend",
          collapsed: false,
          items: [
            {
              text: "Overview",
              docFooterText: "API Server",
              link: "/backend/intro",
            },
            {
              text: "Routing",
              link: "/backend/routing",
            },
            {
              text: "Request Context",
              link: "/backend/context",
            },
            {
              text: "Type Safety",
              collapsed: false,
              link: "/backend/type-safety",
            },
            {
              text: "Validation",
              collapsed: false,
              items: [
                {
                  text: "Overview",
                  docFooterText: "Backend Validation",
                  link: "/backend/validation/intro",
                },
                {
                  text: "Params",
                  link: "/backend/validation/params",
                },
                {
                  text: "Payloads",
                  link: "/backend/validation/payload",
                },
                {
                  text: "Responses",
                  link: "/backend/validation/response",
                },
                {
                  text: "Skip Validation",
                  link: "/backend/validation/skip-validation",
                },
                {
                  text: "Validation Errors",
                  docFooterText: "Backend Validation - Errors",
                  link: "/backend/validation/error-handling",
                },
              ],
            },
            {
              text: "Middleware",
              collapsed: false,
              link: "/backend/middleware",
            },
            {
              text: "Cascading Middleware",
              collapsed: false,
              link: "/backend/cascading-middleware",
            },
            {
              text: "Edge Middleware",
              collapsed: false,
              link: "/backend/edge-middleware",
            },
            {
              text: "Error Handling",
              collapsed: false,
              link: "/backend/error-handling",
            },
            {
              text: "Aliases",
              link: "/backend/aliases",
            },
            {
              text: "Custom Templates",
              link: "/backend/custom-templates",
            },
            {
              text: "Testing",
              docFooterText: "Backend - Testing",
              link: "/backend/testing",
            },
          ],
        },
        {
          text: "Frontend",
          collapsed: false,
          items: [
            {
              text: "Overview",
              docFooterText: "Framework Integration",
              link: "/frontend/intro",
            },
            {
              text: "Application",
              link: "/frontend/application",
            },
            {
              text: "Routing",
              link: "/frontend/routing",
            },
            {
              text: "Layouts",
              link: "/frontend/layouts",
            },
            {
              text: "Data Loaders",
              link: "/frontend/data-loaders",
            },
            {
              text: "Validation",
              collapsed: false,
              items: [
                {
                  text: "Overview",
                  docFooterText: "Frontend Validation",
                  link: "/frontend/validation/intro",
                },
                {
                  text: "Params",
                  link: "/frontend/validation/params",
                },
                {
                  text: "Query",
                  link: "/frontend/validation/query",
                },
                {
                  text: "Error Files",
                  docFooterText: "Frontend Validation - Error Files",
                  link: "/frontend/validation/errors",
                },
              ],
            },
            {
              text: "_/use Hooks",
              docFooterText: "Frontend - _/use Hooks",
              link: "/frontend/hooks",
            },
            {
              text: "Server-Side Render",
              link: "/frontend/server-side-render",
            },
            {
              text: "Static Site Generation",
              link: "/frontend/static-site-generation",
            },
            {
              text: "Error Boundaries",
              link: "/frontend/error-boundaries",
            },
            {
              text: "Error Pages",
              link: "/frontend/error-pages",
            },
            {
              text: "TanStack Query",
              link: "/frontend/tanstack-query",
            },
            {
              text: "Navigation",
              link: "/frontend/navigation",
            },
            {
              text: "Custom Templates",
              link: "/frontend/custom-templates",
            },
            {
              text: "MDX Content",
              link: "/frontend/mdx",
            },
            {
              text: "Testing",
              docFooterText: "Frontend - Testing",
              link: "/frontend/testing",
            },
          ],
        },
        {
          text: "Validation",
          collapsed: false,
          items: [
            {
              text: "Basics",
              docFooterText: "Runtime Validation",
              link: "/validation/intro",
            },
            {
              text: "VRefine for Refinement",
              link: "/validation/refine",
            },
            {
              text: "Type Names",
              link: "/validation/type-names",
            },
            {
              text: "Localization",
              docFooterText: "Validation - Localization",
              link: "/validation/localization",
            },
            {
              text: "About Performance",
              docFooterText: "Validation - Performance",
              link: "/validation/performance",
            },
            {
              text: "Silent Failure Checklist",
              docFooterText: "Validation - Silent Failures",
              link: "/validation/gotchas",
            },
          ],
        },
        {
          text: "Fetch Clients",
          collapsed: false,
          items: [
            {
              text: "Basics",
              docFooterText: "Fetch Clients",
              link: "/fetch/intro",
            },
            {
              text: "Quick Start",
              link: "/fetch/start",
            },
            {
              text: "Integration",
              link: "/fetch/integration",
            },
            {
              text: "Isomorphic Clients",
              docFooterText: "Isomorphic Clients",
              link: "/fetch/isomorphic-clients",
            },
            {
              text: "Validation",
              link: "/fetch/validation",
            },
            {
              text: "Type Safety",
              link: "/fetch/type-safety",
            },
            {
              text: "Error Handling",
              link: "/fetch/error-handling",
            },
          ],
        },
        {
          text: "Sidecars",
          collapsed: false,
          items: [
            {
              text: "Overview",
              docFooterText: "Sidecars",
              link: "/sidecar/intro",
            },
            {
              text: "Config",
              docFooterText: "Sidecar config",
              link: "/sidecar/config",
            },
            {
              text: "Entry and runner",
              docFooterText: "Entry and runner",
              link: "/sidecar/entry",
            },
            {
              text: "In development",
              docFooterText: "Sidecars in development",
              link: "/sidecar/development",
            },
            {
              text: "Testing",
              docFooterText: "Sidecar Testing",
              link: "/sidecar/testing",
            },
            {
              text: "Preview and production",
              docFooterText: "Sidecars in production",
              link: "/sidecar/production",
            },
          ],
        },
        {
          text: "OpenAPI",
          collapsed: false,
          items: [
            {
              text: "Overview",
              docFooterText: "OpenAPI",
              link: "/openapi/intro",
            },
            {
              text: "Config",
              docFooterText: "OpenAPI config",
              link: "/openapi/config",
            },
            {
              text: "Generated spec",
              docFooterText: "OpenAPI: generated spec",
              link: "/openapi/spec",
            },
          ],
        },
        {
          text: "Dev / Build / Run",
          collapsed: false,
          items: [
            {
              text: "Development Workflow",
              docFooterText: "Development Workflow",
              link: "/dev-build-run/development-workflow",
            },
            {
              text: "Production Preview",
              link: "/dev-build-run/production-preview",
            },
            {
              text: "Building for Production",
              link: "/dev-build-run/building-for-production",
            },
          ],
        },
        {
          text: "FAQ / LLMs",
          collapsed: true,
          items: [
            {
              text: "FAQ",
              link: "/faq",
            },
            {
              text: "Agents",
              link: "/agents",
            },
            {
              text: "Docs List",
              link: "/llms.txt",
            },
            {
              text: "Full Docs",
              link: "/llms-full.txt",
            },
          ],
        },
      ],

      "/blog/": [
        {
          text: "Blog",
          items: [{ text: "All posts", link: "/blog/" }],
        },
        {
          text: "2026",
          items: blogSidebarItems("2026") as never,
        },
        {
          text: "Retrospective",
          items: blogSidebarItems("retrospective", {
            sortMenusOrderByDescending: false,
            useTitleFromFrontmatter: true,
            frontmatterTitleFieldName: "sidebarTitle",
          }) as never,
        },
      ],
    },

    socialLinks: [{ icon: "github", link: "https://github.com/kosmojs/kosmo" }],

    footer: {
      message: "Released under the MIT License.",
      copyright: "Copyright © 2025-PRESENT Slee Woo",
    },
  },
});
