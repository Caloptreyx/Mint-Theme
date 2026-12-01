/**
 * Up to two letters or digits for a server name, uppercased like core's account avatar ("My Craft" is MC,
 * "Survival" SU): the first of the first two words, or the first two of a single word. Only letters and digits get
 * in; `''` for a name without any.
 */
export function initials(name: string): string {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const letters = words.length > 1 ? [...words[0]][0] + [...words[1]][0] : [...(words[0] ?? '')].slice(0, 2).join('');
  return letters.toUpperCase();
}

/**
 * The slim rail's server tile: `initials()` as a quoted CSS string for `content: var(...)`. Letters and digits need
 * no escaping, so nothing in the user's name can break out; `""` for a name without any.
 */
export function railInitials(name: string): string {
  return `"${initials(name)}"`;
}
