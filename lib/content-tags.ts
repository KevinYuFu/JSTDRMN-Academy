/**
 * Tags for the shared public reads in lib/content.ts.
 * A save action refreshes only the tags for the rows it changed.
 */

export const contentTags = {
  courses: "courses",
  cohorts: "cohorts",
  mentors: "mentors",
  events: "events",
  skillTree: "skill-tree",
  course: (slug: string) => `course:${slug}`,
  lessons: (courseId: string) => `lessons:${courseId}`,
  /** No action edits tracks today, so nothing calls updateTag for this. The read expires with the shared cache life. */
  tracks: (courseId: string) => `tracks:${courseId}`,
  pageCopy: (page: "events" | "sessions") => `page-copy:${page}`,
} as const;

/**
 * stale 300 lets the browser show content up to 5 minutes old.
 * revalidate and expire are about an hour. expire has to be longer than revalidate.
 */
export const contentCacheLife = { stale: 300, revalidate: 3600, expire: 3601 };

/** Calls update once per tag. Blank and repeated tags are skipped. */
export function eachContentTag(tags: readonly string[], update: (tag: string) => void) {
  const seen = new Set<string>();
  for (const tag of tags) {
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    update(tag);
  }
}
