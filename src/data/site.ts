// All site content lives here. Edit this file to change copy across the site.
// Anything with `sample: true` is NOT real — replace it before launch.

export const site = {
  name: 'OneVisionMinds',
  // Contact details. Empty values are hidden on the site.
  email: 'hello@onevisionminds.com',
  phone: '',
  address: '',
  socials: [] as { label: string; href: string }[],
  // TODO: paste a form endpoint (Formspree, Basin, your own API) so the contact form can send.
  formEndpoint: '',
};

// Filtered into `nav` at the bottom of this file, once `cases` is known.
const allNav = [
  { label: 'Services', href: '/services' },
  { label: 'About us', href: '/about' },
  { label: 'Clients success', href: '/work' },
];

export const hero = {
  before: 'Welcome to',
  brand: 'OneVisionMinds,',
  // Two lines on wide screens: line one ends after "businesses".
  after: 'we help businesses',
  line2: 'build, automate and market what’s next.',
};

export const about = {
  intro:
    'At OneVisionMinds we build, automate and market for agencies and growing businesses, so they can take on more work without hiring for every skill it takes to deliver it.',
  points: [
    { title: 'Build', text: 'Websites, apps and digital platforms, designed and shipped under your brand or ours.' },
    { title: 'Automate', text: 'We turn the repetitive work your team does by hand into workflows that run on their own.' },
    { title: 'Market', text: 'From creative production to scaling campaigns, we handle the whole marketing chain.' },
  ],
};

export type ServiceId = 'websites' | 'apps' | 'automation' | 'marketing';

export const services: {
  id: ServiceId;
  title: string;
  text: string;
  points: string[];
}[] = [
  {
    id: 'websites',
    title: 'Websites and web platforms',
    text: 'Marketing sites, portals and web platforms, designed and built to launch, then looked after once they are live.',
    points: ['Marketing websites', 'Web platforms and portals', 'E-commerce', 'Ongoing care and updates'],
  },
  {
    id: 'apps',
    title: 'Apps and digital products',
    text: 'Mobile and web apps taken from idea to release, for your clients or as a product of your own.',
    points: ['Mobile apps', 'Web apps', 'MVPs and new products', 'Product design'],
  },
  {
    id: 'automation',
    title: 'Business automation',
    text: 'The manual, repetitive work a team does every week, rebuilt as workflows that run themselves.',
    points: ['Workflow automation', 'System integrations', 'Internal tools', 'Reporting that builds itself'],
  },
  {
    id: 'marketing',
    title: 'Marketing and creative production',
    text: 'Creatives, content and campaigns, produced on brand and scaled once we find what works.',
    points: ['Creative production', 'Content for social, web and email', 'Paid and organic campaigns', 'Growth and scaling'],
  },
];

export const audience = {
  label: 'OneVisionMinds',
  title: 'A partner for your industry',
  text: 'We work behind agencies and directly with businesses, whatever they sell.',
  items: [
    'Creative agencies',
    'Marketing agencies',
    'Web studios',
    'Startups',
    'E-commerce',
    'SaaS',
    'Real estate',
    'Education',
    'Hospitality',
    'Healthcare',
  ],
};

export const steps = [
  { title: 'Discovery & Planning', text: 'We learn the goal, the audience and the deadline, then plan what needs to be built, automated or marketed.' },
  { title: 'Design & Prototyping', text: 'We shape the product, flows and creative, and agree them with you before anything is built.' },
  { title: 'Build & Automate', text: 'We develop the website, app or workflow, testing as we go and keeping you updated at every step.' },
  { title: 'Launch & Market', text: 'We launch, then put the creative and campaigns behind it so the right people find it.' },
  { title: 'Scale & Support', text: 'We measure what works, improve it and scale it, and stay on to keep everything running.' },
];

// Growth figure supplied by OneVisionMinds.
export const stat = {
  title: 'Growth',
  label: 'Typical result for clients',
  value: 43,
  suffix: '%',
  sample: false,
};

export const grow = { left: 'Make your', right: 'business grow' };

export const cases: {
  slug: string;
  category: string;
  title: string;
  tags: string[];
  summary: string;
  sample: boolean;
}[] = [
  {
    slug: 'sample-agency-website',
    category: 'Agency partner',
    title: 'White-label website delivered for a partner agency’s client',
    tags: ['Websites', 'White-label'],
    summary: 'Example project. The full case study is coming soon.',
    sample: true,
  },
  {
    slug: 'sample-ops-automation',
    category: 'Service business',
    title: 'Weekly reporting automated from two days of copy-paste',
    tags: ['Automation'],
    summary: 'Example project. The full case study is coming soon.',
    sample: true,
  },
  {
    slug: 'sample-product-launch',
    category: 'Startup',
    title: 'New app built and launched with a full creative campaign',
    tags: ['Apps', 'Marketing'],
    summary: 'Example project. The full case study is coming soon.',
    sample: true,
  },
  {
    slug: 'sample-ecommerce-growth',
    category: 'E-commerce brand',
    title: 'Store rebuilt and scaled with always-on paid campaigns',
    tags: ['Websites', 'Marketing'],
    summary: 'Example project. The full case study is coming soon.',
    sample: true,
  },
];

// Clients Success (home section, Work page link) stays hidden until at least one real (non-sample) case is added.
export const hasRealCases = cases.some((c) => !c.sample);
export const nav = allNav.filter((n) => n.href !== '/work' || hasRealCases);

// No real reviews yet: these render as clearly marked samples.
export const reviews = [
  { client: 'Client 1', who: '[Name] — [Role]', text: 'A review from one of our partner agencies will appear here soon.', sample: true },
  { client: 'Client 2', who: '[Name] — [Role]', text: 'A review from a business we built, automated or marketed for will appear here soon.', sample: true },
  { client: 'Client 3', who: '[Name] — [Role]', text: 'A review about working with OneVisionMinds as part of the team will appear here soon.', sample: true },
  { client: 'Client 4', who: '[Name] — [Role]', text: 'A review about a launch or campaign we ran will appear here soon.', sample: true },
  { client: 'Client 5', who: '[Name] — [Role]', text: 'A review about an automation that saved a team time will appear here soon.', sample: true },
];

export const faqs = [
  {
    q: 'Do you work white-label for agencies?',
    a: 'Yes. We can work entirely under your agency’s brand, so your client only ever sees you, or openly alongside your team. You choose, project by project.',
  },
  {
    q: 'Do I need all three: build, automate and market?',
    a: 'No. Bring us one service or all of them. Many partners start with the work they are most stretched on and add the rest when it makes sense.',
  },
  {
    q: 'What kind of work can you automate?',
    a: 'Any repetitive work a team does by hand: moving data between tools, rebuilding the same report every week, chasing approvals or onboarding customers. We turn it into workflows that run on their own.',
  },
  {
    q: 'Do you work with businesses directly?',
    a: 'Yes. Agencies are at the centre of how we work, but businesses come to us directly for the same services.',
  },
  {
    q: 'How do we get started?',
    a: 'Send a short brief through the contact page with what you need built, automated or marketed. We come back with questions and a plan.',
  },
];

export const closing =
  'Whether you need a website, an app, an automated workflow or a campaign that scales, OneVisionMinds is the partner that runs it end to end, under your brand or alongside your team.';
