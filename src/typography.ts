/**
 * Curly apostrophes and quotes for text that comes from data files (skill and
 * package summaries) and is shown as reading text. Data files keep their
 * straight quotes for the agents and tools that read them.
 */
export function curly(text: string): string {
  return text
    .replace(/(^|[\s([—-])"/g, "$1“")
    .replace(/"/g, "”")
    .replace(/(^|[\s([—-])'(?=\w)/g, "$1‘")
    .replace(/'/g, "’");
}
