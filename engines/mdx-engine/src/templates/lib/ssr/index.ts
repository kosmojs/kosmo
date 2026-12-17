import type {
  RenderToStringWrapper,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
import { serverRenderFactory } from "kosmojs/pages";
import { renderToString as renderToStringOrig } from "preact-render-to-string";

import type { Route, RouteComponent } from "../base";

const generateHeaderTags = ({ frontmatter, loaderData }: Route) => {
  const tags: Array<string> = [];

  if (typeof frontmatter?.title === "string") {
    tags.push(`<title>${frontmatter.title}</title>`);
  }

  if (typeof frontmatter?.description === "string") {
    tags.push(`<meta name="description" content="${frontmatter.description}">`);
  }

  if (Array.isArray(frontmatter?.head)) {
    for (const [tag, attrs] of frontmatter.head) {
      const attrStr = Object.entries(attrs)
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");
      tags.push(`<${tag} ${attrStr}>`);
    }
  }

  tags.push(
    `<script>window.__KOSMO_HYDRATION_DATA__ = JSON.parse(${JSON.stringify(JSON.stringify(loaderData))});</script>`,
  );

  return tags;
};

export const renderWrapper: SSRRenderWrapper = (_context, render) => render();

export const renderToString: RenderToStringWrapper<
  () => RouterFactoryReturn<Promise<RouteComponent>, { route: Route }>
> = async (resolver, { headerTags = [] } = {}) => {
  const { component, route } = await resolver();
  const html = renderToStringOrig(component);
  return {
    head: [...headerTags, ...generateHeaderTags(route)].join("\n"),
    html,
  };
};

export default serverRenderFactory<false>();
