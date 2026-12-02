export function parseTags(tags: string | null | undefined): string[] {
  const trimmedTags = (tags ?? "")
    .split(",")
    .map((tag) => {
      return tag.trim();
    })
    .filter(Boolean);
  return [...new Set(trimmedTags)];
}
