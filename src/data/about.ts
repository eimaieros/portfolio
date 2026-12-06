export const intro = [
  'I have been building for the web since 2020: client sites in Portugal, Italy and Angola, a travel company I have worked with for six years, and in 2026 the platform behind one of the largest music festivals in the world.',
  'I work across the stack. TypeScript and React on the front, Node, PHP and Python on the back, PostgreSQL underneath, and I care as much about how a page feels to use as about how it is put together. I am at my best on the unglamorous part: the night the traffic arrives, the webhook that never comes, the frame that drops.',
];

export const capabilities = [
  {
    word: 'Build',
    title: 'Fullstack development',
    text: 'Front end and back end, from a landing page to a platform that has to stay up when tens of thousands of people arrive at once.',
    tools: ['TypeScript', 'React', 'Next.js', 'Node', 'PHP', 'Python', 'FastAPI', 'Django', 'PostgreSQL', 'WordPress'],
  },
  {
    word: 'Hold',
    title: 'Performance and reliability',
    text: 'Traffic spikes, idempotent writes, tests against a real database, Core Web Vitals. The work nobody sees until it is missing.',
    tools: ['Load', 'Caching', 'Redis', 'Celery', 'Docker', 'CI', 'Lighthouse'],
  },
  {
    word: 'Design',
    title: 'Interface and experience',
    text: 'Web UX/UI at IADE and a habit of sketching before coding. Layout, motion and the small decisions that make a page easy to move through.',
    tools: ['Figma', 'Adobe CC', 'Accessibility', 'Design systems'],
  },
  {
    word: 'Grow',
    title: 'SEO and content',
    text: '1.1M organic sessions at Rock in Rio, the largest channel. Technical SEO, structured data and pages that load before people give up.',
    tools: ['Technical SEO', 'Analytics', 'Search Console', 'Video', 'Blender'],
  },
];

export interface Step {
  when: string;
  title: string;
  org: string;
  text: string;
  kind: 'work' | 'study';
}

export const path: Step[] = [
  {
    when: '2026',
    title: 'Tech Manager & Fullstack Developer',
    org: 'Rock in Rio Lisboa',
    text: 'Ran the official festival platform from February to July: 1.9M users, 18M events, no downtime.',
    kind: 'work',
  },
  {
    when: '2020 – now',
    title: 'Web and multimedia, freelance',
    org: 'Portugal · Italy · Angola',
    text: 'Client sites end to end: design, build, hosting, SEO, media and the conversation with the client. Main client: NH Concierge Services.',
    kind: 'work',
  },
  {
    when: '2025',
    title: 'CS50’s Introduction to AI with Python',
    org: 'Harvard University · edX',
    text: 'Search, knowledge, probability, optimisation, learning, neural networks and language.',
    kind: 'study',
  },
  {
    when: '2024',
    title: 'Master’s in Web UX/UI',
    org: 'IADE · Universidade Europeia',
    text: 'Research, interaction design and interfaces for the web.',
    kind: 'study',
  },
  {
    when: '2023',
    title: 'Web developer, Erasmus+',
    org: 'NKEY · Tuscany, Italy',
    text: 'Four months of web pages, forms, WordPress themes and API integrations, in another language and another market.',
    kind: 'work',
  },
  {
    when: '2023',
    title: 'Multimedia production and digital marketing, internship',
    org: 'ProEleven Football Management',
    text: 'Video, graphics, social media and events for players and partners.',
    kind: 'work',
  },
  {
    when: '2020 – 2023',
    title: 'BSc in Multimedia Engineering',
    org: 'ISTEC · Lisbon',
    text: 'Programming, web and interactive media.',
    kind: 'study',
  },
];

export const quotes = [
  {
    text: 'Our work crossed over mostly when new content had to go up or changes had to be made to the site, often on very tight timings, especially during the festival days. Rodrigo made himself available to take the content, implement the changes and solve the technical issues that came up along the way.',
    original:
      'O nosso trabalho cruzava-se sobretudo quando era necessário colocar novos conteúdos ou fazer alterações no site, muitas vezes com timings bastante apertados, especialmente durante os dias de festival. O Rodrigo mostrou-se disponível para receber os conteúdos, implementar as alterações necessárias e resolver as questões técnicas que iam surgindo.',
    name: 'João Pedro Franco',
    role: 'Creative Designer, Rock in Rio Lisboa',
  },
  {
    text: 'He always showed autonomy, responsibility and the ability to meet the objectives and deadlines set, fitting in well with our team and with the way the company runs. I recommend him for projects and roles in web development, multimedia and digital production.',
    original:
      'Demonstrou sempre autonomia, responsabilidade e capacidade para cumprir os objetivos e prazos definidos, integrando-se muito bem na nossa equipa e na dinâmica da empresa. (…) recomendando-o para projetos e funções nas áreas de desenvolvimento web, multimédia e produção digital.',
    name: 'Vitor Gonçalves',
    role: 'CFO, ProEleven',
  },
];
