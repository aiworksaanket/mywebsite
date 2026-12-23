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

/** True only while the home page opens with a dark hero (HeroGlow.astro, Hero.astro): light header text over it. */
export const darkHero = false;

export const hero = {
  before: 'Welcome to',
  brand: 'OneVisionMinds,',
  // Two lines on wide screens: line one ends after "businesses".
  after: 'we help businesses',
  line2: 'build, automate and market what’s next.',
};

export const about = {
  intro:
    'OneVisionMinds is a digital team for businesses that want to grow. We design and build what your customers use, take the manual work out of running it, and put it in front of the people you want to reach.',
  points: [
    { title: 'Build', text: 'Websites, apps and platforms that look right, load fast and are easy for your customers to use.' },
    { title: 'Automate', text: 'We look at how work moves through your business and take the slow, manual steps out of it.' },
    { title: 'Market', text: 'From creative production to scaling campaigns, we handle the whole marketing chain.' },
  ],
};

export type ServiceId = 'websites' | 'apps' | 'automation' | 'marketing';

export const services: {
  id: ServiceId;
  title: string;
  /** One line: the home page and the contact form. */
  text: string;
  /** The fuller description on the Services page. */
  detail: string;
  /** Who it suits, in one line. */
  fit: string;
  points: { title: string; text: string }[];
}[] = [
  {
    id: 'websites',
    title: 'Websites and web platforms',
    text: 'Marketing sites, portals and online stores, designed around what you sell and built to turn visitors into customers.',
    detail:
      'Your website is often the first place a customer meets you. We plan it around your customers and what they need to know, design it to be clear and fast, and build it to be easy to update. Every page gets a job: explaining what you do, answering questions or getting someone to call.',
    fit: 'Right for you if your website is out of date, hard to change or not bringing in enquiries.',
    points: [
      { title: 'Marketing websites', text: 'Sites that explain what you do and turn visitors into enquiries.' },
      { title: 'Web platforms and portals', text: 'Customer portals, booking systems and members’ areas built around how you work.' },
      { title: 'E-commerce', text: 'Online stores that are easy to browse, quick to check out and simple to manage.' },
      { title: 'Ongoing care and updates', text: 'Fixes, updates and new pages once the site is live.' },
    ],
  },
  {
    id: 'apps',
    title: 'Apps and digital products',
    text: 'Mobile and web apps taken from first idea to launch, designed screen by screen and built to grow with your users.',
    detail:
      'We take an app from the first idea to release: shaping what it should do, designing every screen, building it and launching it. We start with the version that proves the idea, then grow it with the people who use it.',
    fit: 'Right for you if you have an idea for an app, or a process that would work better as one.',
    points: [
      { title: 'Mobile apps', text: 'iOS and Android apps your customers can download and use every day.' },
      { title: 'Web apps', text: 'Browser-based tools your customers or staff log into, with nothing to install.' },
      { title: 'MVPs and new products', text: 'A first version built quickly, so you can test the idea with real users.' },
      { title: 'Product design', text: 'User flows, screen designs and clickable prototypes, so you can try the app before it is built.' },
    ],
  },
  {
    id: 'automation',
    title: 'Business automation',
    text: 'Your tools connected and the routine admin automated, so the work gets done without anyone doing it by hand.',
    detail:
      'Most teams lose hours every week to copying data between tools, chasing approvals and rebuilding the same reports. We map how that work happens today, connect your tools and automate the steps, so your team gets that time back for customers.',
    fit: 'Right for you if your team spends time every week on work a computer could do.',
    points: [
      { title: 'Workflow automation', text: 'Data entry, follow-ups and approvals, handled automatically.' },
      { title: 'System integrations', text: 'Your CRM, accounting, store and email tools passing data to each other.' },
      { title: 'Internal tools', text: 'Simple dashboards and admin tools made for the way your team works.' },
      { title: 'Reporting that builds itself', text: 'The numbers you check every week, gathered and up to date without the copy-paste.' },
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing and creative production',
    text: 'Creatives, content and campaigns, produced on brand and scaled once we find what works.',
    detail:
      'Good marketing takes good creative and steady testing. We produce the ads, content and visuals, run campaigns on the channels your customers use, measure what works and put more behind it.',
    fit: 'Right for you if you want more of the right people to find and choose your business.',
    points: [
      { title: 'Creative production', text: 'Ads, graphics, video and copy made to your brand.' },
      { title: 'Content for social, web and email', text: 'Regular posts, articles and newsletters that keep you in front of customers.' },
      { title: 'Paid and organic campaigns', text: 'Campaigns on search and social, set up, run and reported on clearly.' },
      { title: 'Growth and scaling', text: 'More budget and effort behind what works, less behind what doesn’t.' },
    ],
  },
];

export const audience = {
  label: 'OneVisionMinds',
  title: 'A partner for your industry',
  text: 'Whatever you sell, we bring the same care to building, automating and marketing it.',
  items: [
    'Startups',
    'Professional services',
    'Retail',
    'E-commerce',
    'SaaS',
    'Real estate',
    'Education',
    'Hospitality',
    'Healthcare',
    'Fitness and wellness',
  ],
};

export const steps = [
  { title: 'Discovery & Planning', text: 'We learn your goal, your customers and your deadline, and look at what you already have. Then we plan what needs to be built, automated or marketed, and agree it with you.' },
  { title: 'Design & Prototyping', text: 'We shape the product, the flows and the creative, and show you how it will look and work. Nothing is built until you are happy with the direction.' },
  { title: 'Build & Automate', text: 'We develop the website, app or workflow in stages and test each one properly, so problems are caught early instead of at launch.' },
  { title: 'Launch & Market', text: 'We launch carefully and check that everything works, then put the creative and campaigns behind it so the right people find it.' },
  { title: 'Scale & Support', text: 'We measure what works, improve it and scale it, and keep everything supported as your business grows.' },
];

/** Home: why work with us. */
export const why = {
  title: 'Why businesses work with OneVisionMinds',
  text: 'Growing online usually means hiring a designer, a developer, an automation specialist and a marketer, then keeping them all in step. With us, that is one conversation.',
  items: [
    { title: 'You explain it once', text: 'Strategy, design, development, automation and marketing all work from the same plan, so nothing is repeated or handed across.' },
    { title: 'Built to work together', text: 'Your website, tools and campaigns are set up to connect, so an enquiry from an ad lands straight where your team needs it.' },
    { title: 'Scope and price up front', text: 'Before any work begins you know what is included, what it costs and when it will be ready.' },
    { title: 'Focused on results', text: 'We judge the work by what it does for your business: more enquiries, more sales, fewer hours lost to admin.' },
  ],
};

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
    slug: 'sample-services-website',
    category: 'Professional services',
    title: 'Website rebuilt to turn visitors into booked calls',
    tags: ['Websites'],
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
  { client: 'Client 1', who: '[Name] — [Role]', text: 'A review from a business we built a website for will appear here soon.', sample: true },
  { client: 'Client 2', who: '[Name] — [Role]', text: 'A review about an app we took from idea to launch will appear here soon.', sample: true },
  { client: 'Client 3', who: '[Name] — [Role]', text: 'A review about working with OneVisionMinds as part of the team will appear here soon.', sample: true },
  { client: 'Client 4', who: '[Name] — [Role]', text: 'A review about a launch or campaign we ran will appear here soon.', sample: true },
  { client: 'Client 5', who: '[Name] — [Role]', text: 'A review about an automation that saved a team time will appear here soon.', sample: true },
];

export const faqs = [
  {
    q: 'Who do you work with?',
    a: 'Any business that wants to grow online, whether it needs its first website or a full product, automation and marketing setup. We work with you directly, from the first brief to launch and beyond.',
  },
  {
    q: 'Do I need all three: build, automate and market?',
    a: 'No. Most clients start with whatever matters most right now, often a new website, and add the rest later.',
  },
  {
    q: 'What kind of work can you automate?',
    a: 'Any repetitive work a team does by hand: moving data between tools, rebuilding the same report every week, chasing approvals or onboarding customers. If a task follows the same steps every time, it can usually be automated.',
  },
  {
    q: 'What happens after launch?',
    a: 'We keep looking after it. Sites and apps get updates and fixes, automations are checked and kept running, and campaigns keep being tested and improved for as long as you want us to.',
  },
  {
    q: 'How much does a project cost?',
    a: 'It depends on the scope: a single landing page and a full app are very different jobs. We price each project from your brief, so the number reflects what you actually need.',
  },
  {
    q: 'How long does it take?',
    a: 'A focused website can move quickly, while an app or a full marketing setup takes longer. Your plan breaks the work into stages, each with a date.',
  },
  {
    q: 'Can you work with what we already have?',
    a: 'Yes. We can improve an existing website, app, set of tools or campaigns instead of starting again, when that is the better route.',
  },
  {
    q: 'Will we know how the project is going?',
    a: 'Yes. We share regular updates and working previews, so you can give feedback along the way instead of waiting for the end.',
  },
  {
    q: 'How do we get started?',
    a: 'Send us a short brief. It takes a few minutes, and the contact page shows what to include. We take it from there.',
  },
];

/** Contact page: what a useful brief covers. */
export const briefTips = [
  'What you want to achieve, and what you think you need',
  'Who it is for and who will use it',
  'Any deadline or launch date',
  'What you already have in place',
];

export const closing =
  'Whether you need a website, an app, an automated workflow or a campaign that scales, OneVisionMinds runs it end to end for your business.';
