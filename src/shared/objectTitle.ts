const TITLE_FIELDS = ['title', 'name', 'headline', 'subject', 'label'];

/** Picks a human-readable title from an object's properties, if it has any text. */
export function getObjectTitle(props: Record<string, unknown>): string | undefined {
  for (const field of TITLE_FIELDS) {
    if (props[field] && typeof props[field] === 'string') {
      return props[field] as string;
    }
  }
  // Fallback to the longest text property, tie-broken by key. Picking the
  // first property instead made the same collection title some cards with
  // their content and others with their category, because the server does
  // not promise a property order.
  const [first] = Object.entries(props)
    .filter(([, value]) => typeof value === 'string' && value.length > 0)
    .sort((a, b) => {
      const byLength = (b[1] as string).length - (a[1] as string).length;
      return byLength !== 0 ? byLength : a[0].localeCompare(b[0]);
    });
  return first?.[1] as string | undefined;
}
