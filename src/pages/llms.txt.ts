import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { cases, archiveWork } from '../data/work';
import { path } from '../data/about';

export const GET: APIRoute = () => {
  const lines = [
    `# ${site.name}`,
    '',
    `> ${site.role} in ${site.location}. ${site.availability}; ${site.relocation.toLowerCase()} (${site.workModes.toLowerCase()}). Kept the Rock in Rio Lisboa 2026 platform up for 1.9M users with no downtime; builds backends that hold under load.`,
    '',
    `Contact: ${site.email} · ${site.links.linkedin} · ${site.links.github}`,
    '',
    '## Case studies',
    '',
    ...cases.map((c) => `- [${c.title}](${site.url}/work/${c.slug}/): ${c.summary} (${c.kind}, ${c.year}; ${c.tags.join(', ')})`),
    '',
    '## Experience and education',
    '',
    ...path.map((p) => `- ${p.when}: ${p.title}, ${p.org}. ${p.text}`),
    '',
    '## Other',
    '',
    `- [CV](${site.url}/cv/): one-page curriculum vitae`,
    ...archiveWork.map((a) => `- [${a.title}](${a.href}): ${a.detail}`),
    `- Languages: ${site.languages.map((l) => `${l.name} (${l.level})`).join(', ')}`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
