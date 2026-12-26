<script setup>
import { data as posts } from './posts.data'

const months = []
for (const post of posts) {
  const last = months[months.length - 1]
  if (last && last.label === post.month) {
    last.posts.push(post)
  } else {
    months.push({ label: post.month, posts: [post] })
  }
}
</script>

![KosmoJS Blog](/images/blog-hero.png)

# Blog

<h3 class="lede">Notes on building with KosmoJS.</h3>

<section v-for="month in months" :key="month.label" class="post-month">
  <h2 class="post-month-title">{{ month.label }}</h2>
  <ul class="post-list">
    <li v-for="post of month.posts" :key="post.url">
      <a :href="post.url" class="post-card">
        <img
          v-if="post.image"
          :src="post.image"
          :alt="post.title"
          class="post-card-image"
          loading="lazy"
        />
        <div class="post-card-body">
          <div class="post-card-meta">
            <time :datetime="post.date.iso">{{ post.date.string }}</time>
            <template v-if="post.readingTime">
              <span> &middot; </span>
              <span class="reading-time">{{ post.readingTime }} min read</span>
            </template>
          </div>
          <h3 class="post-card-title">{{ post.title }}</h3>
          <p v-if="post.description" class="post-card-description">
            {{ post.description }}
          </p>
        </div>
      </a>
    </li>
  </ul>
</section>

<style scoped>
.lede {
  color: var(--vp-c-text-2);
  margin-bottom: 0;
}

.post-month {
  margin-top: 40px;
}

.post-month:first-of-type {
  margin-top: 32px;
}

.post-month-title {
  display: flex;
  align-items: center;
  gap: 16px;
  margin: 0;
  border-top: 0;
  padding: 0;
  background: none;
  font-family: var(--kx-font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.post-month-title::before,
.post-month-title::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--vp-c-divider);
}

.post-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.post-list li {
  margin: 0;
  padding: 0;
}

.post-card {
  display: flex;
  align-items: stretch;
  gap: 18px;
  padding: 16px 18px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--kx-radius);
  background: var(--vp-c-bg-soft);
  text-decoration: none;
  transition:
    border-color 0.2s,
    box-shadow 0.25s var(--kx-ease),
    transform 0.25s var(--kx-ease);
}

.post-card:hover {
  border-color: var(--kx-accent-line);
  box-shadow: var(--kx-shadow-pop);
  transform: translateY(-2px);
}

.post-card-image {
  flex: 0 0 168px;
  width: 168px;
  height: 112px;
  border-radius: calc(var(--kx-radius) - 4px);
  background: var(--vp-c-bg);
  object-fit: cover;
}

.post-card-body {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  min-width: 0;
}

.post-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-family: var(--kx-font-mono);
  font-size: 11.5px;
  color: var(--vp-c-text-2);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.reading-time {
  color: var(--kx-accent);
}

.post-card-title {
  margin: 0;
  font-family: var(--kx-font-display);
  font-size: 18px;
  line-height: 1.3;
  color: var(--vp-c-text-1);
  transition: color 0.15s;
}

.post-card:hover .post-card-title {
  color: var(--kx-accent);
}

.post-card-description {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--vp-c-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

@media (max-width: 640px) {
  .post-card {
    flex-direction: column;
  }

  .post-card-image {
    flex: none;
    width: 100%;
    height: 160px;
  }
}
</style>
