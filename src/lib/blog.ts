import type { CollectionEntry } from 'astro:content';

export type PostEntry = CollectionEntry<'posts'>;

export interface BlogTopic {
  slug: string;
  label: string;
  description: string;
  patterns: RegExp[];
}

export const BLOG_TOPICS: BlogTopic[] = [
  {
    slug: 'karate',
    label: 'Karate',
    description: 'Chito-Ryu karate principles, kata bunkai, stances, and striking mechanics from Jitsu-Do Karate in Newmarket.',
    patterns: [/\bkarate\b/i, /\bkata\b/i, /\bbunkai\b/i, /\bzanshin\b/i, /\bma-ai\b/i, /\bhyoshi\b/i, /\bembusen\b/i, /\bnagashi\b/i, /\bshisei\b/i, /\btokushu\b/i, /\bmetsuke\b/i, /\bkyusho\b/i, /\bgo and ju\b/i, /\bkokyu-ho\b/i, /\brei\b/i],
  },
  {
    slug: 'bjj',
    label: 'BJJ',
    description: 'Gracie Humaita Brazilian Jiu-Jitsu concepts — frames, wedges, escapes, guard play, and rolling strategy.',
    patterns: [/\bbjj\b/i, /\bjiu-?jitsu\b/i, /\bgrappling\b/i, /\bframes?\b/i, /\bwedges?\b/i, /\bescapes?\b/i, /\bsubmissions?\b/i],
  },
  {
    slug: 'self-defense',
    label: 'Self-Defense',
    description: 'Practical, pressure-tested self-defense concepts grounded in biomechanics, distance management, and realism.',
    patterns: [/\bself-?defen[cs]e\b/i, /\bpressure\b/i, /\bdistance\b/i, /\bstriking vs\.? grappling\b/i, /\bhybrid\b/i, /\bforce\b/i],
  },
  {
    slug: 'beginners',
    label: 'Getting Started',
    description: 'What to expect in your first class, first 30 days, and how to choose a martial arts school in Newmarket.',
    patterns: [/\bfirst\b/i, /\bbeginner/i, /\bchoose a martial arts/i, /\bsix weeks\b/i, /\btoo old\b/i, /\bwhy adults quit\b/i, /\bbest activity\b/i],
  },
  {
    slug: 'kids-and-family',
    label: 'Kids & Family',
    description: 'Martial arts for kids, teens, and families — focus, confidence, and training together.',
    patterns: [/\bkids?\b/i, /\bfamily\b/i, /\bchildren\b/i, /\bparents?\b/i],
  },
  {
    slug: 'mindset-and-training',
    label: 'Mindset & Training',
    description: 'Dojo philosophy, fitness, mobility, breathing, and building a sustainable training habit.',
    patterns: [/\bstretching\b/i, /\bfitness\b/i, /\bwarm-?up\b/i, /\bphilosophy\b/i, /\bour story\b/i, /\bproductivity\b/i, /\bbreathe\b/i, /\bawareness\b/i, /\bcompeting\b/i, /\bprogress\b/i],
  },
];

export function estimateReadingTime(body: string | undefined): number {
  if (!body) return 3;
  const words = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`~[\]()-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function getWordCount(body: string | undefined): number {
  if (!body) return 0;
  return body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`~[\]()-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function getPostTopics(post: PostEntry): BlogTopic[] {
  const haystack = `${post.data.title} ${post.data.excerpt} ${post.data.tags.join(' ')}`;
  const matched = BLOG_TOPICS.filter((topic) =>
    topic.patterns.some((pattern) => pattern.test(haystack))
  );
  if (matched.length > 0) return matched;
  return [BLOG_TOPICS[BLOG_TOPICS.length - 1]];
}

export function getRelatedPosts(current: PostEntry, allPosts: PostEntry[], limit = 3): PostEntry[] {
  const currentTopicSlugs = new Set(getPostTopics(current).map((t) => t.slug));
  const currentTags = new Set(current.data.tags.map((t) => t.toLowerCase()));

  return allPosts
    .filter((candidate) => candidate.id !== current.id)
    .map((candidate) => {
      const candidateTopics = getPostTopics(candidate);
      let score = 0;
      for (const topic of candidateTopics) {
        if (currentTopicSlugs.has(topic.slug)) score += 3;
      }
      for (const tag of candidate.data.tags) {
        if (currentTags.has(tag.toLowerCase())) score += 2;
      }
      return { post: candidate, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.post.data.date.valueOf() - a.post.data.date.valueOf();
    })
    .slice(0, limit)
    .map((entry) => entry.post);
}
