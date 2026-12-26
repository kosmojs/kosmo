import { createContentLoader } from "vitepress";

export interface Post {
  title: string;
  url: string;
  description?: string;
  image?: string;
  readingTime?: number;
  date: { time: number; string: string; iso: string };
  month: string;
}

declare const data: Post[];

export { data };

const wordsPerMinute = 200;

export default createContentLoader("blog/*/*.md", {
  excerpt: true,
  render: true,
  transform(raw) {
    return raw
      .map(({ url, frontmatter, excerpt, html }) => {
        const date = formatDate(frontmatter.date || new Date());
        return {
          title: frontmatter.title,
          url,
          description: frontmatter.description ?? excerpt,
          image: frontmatter.image,
          date,
          month: formatMonth(date),
          readingTime: html ? readingTime(html) : undefined,
        };
      })
      .sort((a, b) => b.date.time - a.date.time);
  },
});

function formatDate(raw: string): Post["date"] {
  const source = new Date(raw);
  const date = new Date(source);
  // keep the calendar day stable across timezones for display,
  // while retaining the frontmatter time for same-day ordering
  date.setUTCHours(12, 0, 0, 0);
  return {
    time: +source,
    string: date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    iso: date.toISOString().slice(0, 10),
  };
}

function formatMonth(date: Post["date"]): string {
  return new Date(date.time).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

const readingTime = (html: string) => {
  const text = html.replace(/<[^>]+>/g, " ");
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / wordsPerMinute));
};
