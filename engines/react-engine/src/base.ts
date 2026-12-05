import { styleText } from "node:util";

import type {
  NestedRouteEntry,
  PathToken,
  PathTokenParamPart,
  PathTokenStaticPart,
  RouteEntry,
} from "@kosmojs/core";

export type TransformedEntry = {
  name?: string;
  path?: string;
  index?: true;
  component?: string;
  /** canonical folder name used by errorPages */
  errorKey?: string;
  /** the component is a layout, not a page */
  layout?: boolean;
  children?: Array<TransformedEntry>;
};

export const pathFactory = (pathTokens: Array<PathToken>) => {
  const routeName = pathTokens.map((e) => e.orig).join("/");

  const paramValue = (p: PathTokenParamPart) => {
    if (p.kind === "splat") {
      // React Router v7 uses the unnamed splat syntax * for catch-all routes
      return "*";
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

      if (!/\.\w+$/.test(token.orig)) {
        console.warn(
          `❗${styleText(["red", "bold"], "WARN")}: React Router v7 only supports dot-suffix mixed segments (e.g. :param.html).`,
        );
        console.warn(
          `  ${styleText(["magenta"], token.orig)} in ${styleText(["blue"], routeName)} route won't match as expected.`,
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

export const traverseFactory = () => {
  const hasSplatParam = (token: PathToken | undefined) => {
    if (token?.kind === "param") {
      const param = token.parts[0] as PathTokenParamPart;
      return param?.kind === "splat";
    }
    return false;
  };

  const traverseEntries = (
    entries: Array<NestedRouteEntry>,
  ): Array<TransformedEntry> => {
    return entries.flatMap(({ page, layout, children }) => {
      const { name, pathTokens } = { ...page, ...layout } as RouteEntry;

      if (!pathTokens) {
        // this is unlikely to happen, but still...
        return [];
      }

      const layoutName = `${name}:layout`;
      const path = pathFactory(pathTokens);

      const lastToken = pathTokens.at(-1);

      if (hasSplatParam(lastToken)) {
        if (page && layout) {
          return [
            {
              name: layoutName,
              errorKey: name,
              path,
              component: layout.id,
              layout: true,
              children: [
                // no recursion here - splat params always goes last
                { name, path: "*", component: page.id, errorKey: name },
              ],
            },
          ];
        }

        if (page) {
          return [
            {
              // prefix-only entry, no name no component
              path,
              children: [
                { name, path: "*", component: page.id, errorKey: name },
                ...traverseEntries(children),
              ],
            },
          ];
        }

        if (layout) {
          return [
            {
              name: layoutName,
              errorKey: name,
              path,
              component: layout.id,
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
            name: layoutName,
            errorKey: name,
            path,
            component: layout.id,
            layout: true,
            children: [
              { name, index: true, component: page.id, errorKey: name },
              ...traverseEntries(children),
            ],
          },
        ];
      }

      if (page) {
        return [
          {
            // prefix-only entry, no name no component
            path,
            children: [
              { name, index: true, component: page.id, errorKey: name },
              ...traverseEntries(children),
            ],
          },
        ];
      }

      if (layout) {
        return [
          {
            name: layoutName,
            errorKey: name,
            path,
            component: layout.id,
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

export const randomCongratMessage = () => {
  const messages = [
    "🎉 Well done! You just created a new React route.",
    "🚀 Success! A fresh React route is ready to roll.",
    "🌟 Nice work! Another React route added to your app.",
    "⚡ Quick and easy! Your new React route is good to go.",
    "🥳 Congrats! Your app just leveled up with a new React route.",
    "✨ Fantastic! Your new React route is ready.",
    "🎯 Nailed it! A brand new React route just landed.",
    "💫 Awesome! Another React route joins the lineup.",
  ];
  return messages[Math.floor(Math.random() * messages.length)];
};
