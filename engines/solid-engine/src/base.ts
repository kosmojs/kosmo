import { styleText } from "node:util";

import type {
  NestedRouteEntry,
  PathToken,
  PathTokenParamPart,
  PathTokenStaticPart,
  RouteEntry,
} from "@kosmojs/core";

export type TransformedEntry = {
  name: string;
  path: string;
  component?: string;
  /** canonical folder name used by errorPages */
  errorKey?: string;
  /** the component is a layout, not a page */
  layout?: boolean;
  children?: Array<TransformedEntry>;
};

export const traverseFactory = () => {
  const hasSplatParam = (token: PathToken | undefined) => {
    if (token?.kind === "param") {
      const param = token.parts[0] as PathTokenParamPart;
      return param?.kind === "splat";
    }
    return false;
  };

  const hasOptionalParam = (token: PathToken | undefined) => {
    if (token?.kind === "param") {
      const param = token.parts[0] as PathTokenParamPart;
      return param?.kind === "optional" || hasSplatParam(token);
    }
    return false;
  };

  const traverseEntries = (
    entries: Array<NestedRouteEntry>,
  ): Array<TransformedEntry> => {
    return entries.flatMap(({ page, layout, children }) => {
      const { name, pathTokens } = { ...page, ...layout } as RouteEntry;

      const path = pathFactory(
        pathTokens.map((token) => {
          if (token.kind !== "param") {
            return token;
          }

          /**
           * Force convert to required if a child route carries an optional/splat param -
           * an optional parent segment plus such children is ambiguous in solid-router's nested expansion.
           * Adjacent optionals within one route need no demotion: solid-router
           * expands them natively (`/:a?/:b?` -> `/`, `/:a`, `/:a/:b`).
           * */
          if (children.some((e) => e.page?.pathTokens.some(hasOptionalParam))) {
            return {
              ...token,
              parts: [
                {
                  ...token.parts[0],
                  kind: "required",
                },
              ],
            };
          }

          return token;
        }),
      );

      const lastToken = pathTokens.at(-1);

      if (hasSplatParam(lastToken)) {
        const indexPath = pathFactory([lastToken as never]);

        if (page && layout) {
          return [
            {
              name,
              path,
              component: layout.id,
              errorKey: name,
              layout: true,
              children: [
                // no recursion here - splat params always goes last
                { name, path: indexPath, component: page.id, errorKey: name },
              ],
            },
          ];
        }

        if (page) {
          return [
            {
              name,
              // prefix-only entry, no component
              path,
              children: [
                { name, path: indexPath, component: page.id, errorKey: name },
                ...traverseEntries(children),
              ],
            },
          ];
        }

        if (layout) {
          return [
            {
              name,
              path,
              component: layout.id,
              errorKey: name,
              layout: true,
              children: traverseEntries(children),
            },
          ];
        }

        return [];
      }

      if (page && layout) {
        return [
          {
            name,
            path,
            component: layout.id,
            errorKey: name,
            layout: true,
            children: [
              { name, path: "/", component: page.id, errorKey: name },
              ...traverseEntries(children),
            ],
          },
        ];
      }

      if (page) {
        return [
          {
            name,
            // prefix-only entry, no component
            path,
            children: [
              { name, path: "/", component: page.id, errorKey: name },
              ...traverseEntries(children),
            ],
          },
        ];
      }

      if (layout) {
        return [
          {
            name,
            path,
            component: layout.id,
            errorKey: name,
            layout: true,
            children: traverseEntries(children),
          },
        ];
      }

      return [];
    });
  };

  return traverseEntries;
};

export const pathFactory = (pathTokens: Array<PathToken>) => {
  const routeName = pathTokens.map((e) => e.orig).join("/");

  const paramValue = (p: PathTokenParamPart) => {
    if (p.kind === "splat") {
      return `*${p.name}`;
    }
    if (p.kind === "optional") {
      return `:${p.name}?`;
    }
    return `:${p.name}`;
  };

  return pathTokens
    .flatMap((token) => {
      if (token.kind === "static") {
        return [(token.parts[0] as PathTokenStaticPart).value];
      }

      if (token.kind === "param") {
        return [paramValue(token.parts[0] as PathTokenParamPart)];
      }

      if (token.parts.length) {
        console.warn(
          `❗${styleText(["red", "bold"], "WARN")}: At the moment Solid Router does not support mixed path segments.`,
        );
        console.warn(
          `  ${styleText(["magenta"], token.orig)} segment in ${styleText(["blue"], routeName)} route won't match as expected.`,
        );
        console.warn();
      }

      return [
        token.parts
          .map((part): string => {
            return part.type === "static" ? part.value : paramValue(part);
          })
          .join(""),
      ];
    })
    .join("/");
};

export const randomCongratMessage = () => {
  const messages = [
    "🎉 Well done! You just created a new Solid route.",
    "🚀 Success! A fresh Solid route is ready to roll.",
    "🌟 Nice work! Another Solid route added to your app.",
    "✨ Fantastic! Your new Solid route is good to go.",
    "🎯 Nailed it! A brand new Solid route just landed.",
    "💫 Awesome! Another Solid route joins the party.",
    "⚡ Lightning fast! A new Solid route created successfully.",
  ];
  return messages[Math.floor(Math.random() * messages.length)];
};
