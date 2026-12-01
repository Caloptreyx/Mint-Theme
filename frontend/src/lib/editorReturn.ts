/** The last in-app paths visited (pathname and search), newest last; `RouteTrail` notes them on every page. */
const trail: string[] = [];
const TRAIL_MAX = 8;

export function noteVisit(path: string) {
  if (trail.at(-1) === path) return;
  trail.push(path);
  if (trail.length > TRAIL_MAX) trail.shift();
}

/** The newest path in `visited` that is not `current` (the editor's own), or null when it was opened directly. */
export function previousPath(visited: readonly string[], current: string): string | null {
  for (let i = visited.length - 1; i >= 0; i--) {
    if (visited[i].split('?')[0] !== current) return visited[i];
  }
  return null;
}

/** Where the editor at `current` goes back to: the page it was opened from. */
export const editorReturnPath = (current: string) => previousPath(trail, current);
