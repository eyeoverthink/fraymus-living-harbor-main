// Every .json in src/things is in the city when it is built. An agent adds a file there and touches nothing else.
// The published site is public, so only put files here that anybody may see.
import { openThings, type Opened } from './things.ts';

export function repoThings(): Opened {
  const files = import.meta.glob('../things/*.json', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
  const all = Object.entries(files).map(([path, text]) => openThings(text, path.split('/').pop()));
  return { things: all.flatMap((o) => o.things), problems: all.flatMap((o) => o.problems) };
}
