export const site = {
  url: 'https://rodrigofigueiredo.dev',
  name: 'Rodrigo Figueiredo',
  role: 'Fullstack developer',
  tagline: 'I build web platforms and keep them standing when everyone arrives at once.',
  location: 'Lisbon, Portugal',
  timezone: 'Europe/Lisbon',
  relocation: 'Open to relocation',
  availability: 'Available immediately',
  workModes: 'Remote, hybrid or on-site',
  languages: [
    { name: 'Portuguese', level: 'Native' },
    { name: 'English', level: 'Fluent (C1/C2)' },
    { name: 'Spanish', level: 'Conversational (B1/B2)' },
  ],
  email: 'eimaieros@gmail.com',
  phone: '+351 918 154 191',
  phoneHref: 'tel:+351918154191',
  links: {
    linkedin: 'https://www.linkedin.com/in/rodrigomvfigueiredo/',
    recommendations: 'https://www.linkedin.com/in/rodrigomvfigueiredo/details/recommendations/',
    github: 'https://github.com/eimaieros',
    source: 'https://github.com/eimaieros/portfolio',
  },
  description:
    'Rodrigo Figueiredo is a fullstack developer in Lisbon. He kept the Rock in Rio Lisboa 2026 platform up for 1.9M users with zero downtime, and builds backends that hold under load.',
} as const;

export const nav = [
  { href: '/#work', label: 'Work' },
  { href: '/#lab', label: 'Lab' },
  { href: '/#about', label: 'About' },
  { href: '/#contact', label: 'Contact' },
] as const;
