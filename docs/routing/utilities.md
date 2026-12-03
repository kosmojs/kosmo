---
title: URL Utilities
description: >-
    Build API and page URLs from the typed route maps - apiRouteMap and pageRouteMap from _/core -
    with route parameters, optional params and query strings.
head:
  - - meta
    - name: keywords
      content: url construction, route map, apiRouteMap, pageRouteMap, path utilities,
        query parameters, route parameters, href builder, url builder, api urls
---

The generated route maps hold the same typed path builders the application uses internally.
They are synchronous, require no fetch client or schema, and are reached from `_/core`:

```ts
import { apiRouteMap, pageRouteMap } from "_/core";
```

Both maps are keyed by route name, so an editor completes the routes you actually have.

## API Routes

```ts [pages/example/page.tsx]
import { apiRouteMap } from "_/core";

const users = apiRouteMap["users/[id]"];

users.path([123]);
// -> "/api/users/123"

users.path([123], { query: { include: "posts" } });
// -> "/api/users/123?include=posts"

users.href("https://api.example.com", [123]);
// -> "https://api.example.com/api/users/123"

users.href("https://api.example.com", [123], { query: { include: "posts" } });
// -> "https://api.example.com/api/users/123?include=posts"
```

Multiple parameters follow path order:

```ts
// route: posts/[userId]/comments/[commentId]
const comments = apiRouteMap["posts/[userId]/comments/[commentId]"];

comments.path([456, 789]);
// -> "/api/posts/456/comments/789"
```

When every parameter is optional, the tuple can be left out:

```ts
// route: users/{id}
apiRouteMap["users/{id}"].path();
// -> "/api/users"
```

## Page Routes

`pageRouteMap` works the same way, with the frontend's base path:

```ts
import { pageRouteMap } from "_/core";

const docs = pageRouteMap["docs/{...path}"];

docs.path([["guide", "getting-started"]]);
// -> "/docs/guide/getting-started"

docs.href("https://example.com", [["guide", "getting-started"]]);
// -> "https://example.com/docs/guide/getting-started"
```

Query strings use the same second argument:

```ts
pageRouteMap["blog/{category}"].path([{ category: "news" }], {
  query: { page: 2 },
});
// -> "/blog/news?page=2"
```

These builders only produce strings.
They do not load the fetch client, its schemas, or perform a request.
