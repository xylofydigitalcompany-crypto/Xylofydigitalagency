export interface NavItem {
  label: string;
  href: string;
}

export interface PhilosophyPrinciple {
  number: string;
  title: string;
  description: string;
}

export interface ProcessStage {
  number: string;
  title: string;
  summary: string;
  detail: string;
  deliverableFocus: string;
}

export interface TechnologyItem {
  name: string;
  category: 'Frontend & Spatial' | 'Backend & Data' | 'Commerce & CMS' | 'Design & AI';
  role: string;
}

export interface ValueOutcome {
  number: string;
  title: string;
  description: string;
}

export interface ContactChannel {
  label: string;
  value: string;
  href: string;
}

export const SITE_CONFIG = {
  brandName: 'XYLOFY',
  fullBrandName: 'XYLOFY DIGITAL AGENCY',
  tagline: 'Turning ambitious ideas into powerful digital experiences.',
  hero: {
    headlineLine1: "WE DON'T JUST BUILD DIGITAL.",
    headlineLine2: "WE BUILD WHAT'S NEXT.",
    supporting: 'Turning ambitious ideas into powerful digital experiences.',
    scrollPrompt: "EXPLORE WHAT'S POSSIBLE",
  },
  navigation: [
    { label: 'About', href: '#about' },
    { label: 'Services', href: '#services' },
    { label: 'Work', href: '#work' },
    { label: 'Process', href: '#process' },
    { label: 'Contact', href: '#contact' },
  ] as NavItem[],
  about: {
    headline: 'WE THINK BEYOND THE SCREEN.',
    supporting:
      'Xylofy Digital Agency transforms ideas into meaningful digital experiences through creativity, technology and strategic thinking.',
    principles: [
      {
        number: '01',
        title: 'THINK DIFFERENTLY',
        description:
          'We approach every challenge with creative thinking, questioning convention to uncover clear, original direction.',
      },
      {
        number: '02',
        title: 'BUILD INTELLIGENTLY',
        description:
          'We combine design, development and technology into cohesive architectures engineered for speed and longevity.',
      },
      {
        number: '03',
        title: 'CREATE IMPACT',
        description:
          'We focus on meaningful digital experiences and measurable business value that strengthen how organizations operate and grow.',
      },
    ] as PhilosophyPrinciple[],
  },
  process: {
    headline: 'OUR CREATIVE ENGINE',
    supporting:
      'A disciplined six-stage methodology taking ambitious concepts from early discovery to continuous evolution.',
    stages: [
      {
        number: '01',
        title: 'DISCOVER',
        summary: 'Understand the business, objectives and opportunities.',
        detail:
          'We immerse ourselves in your market landscape, operational workflows, audience behavior, and technical constraints before writing a single line of code.',
        deliverableFocus: 'Stakeholder alignment, technical audit, opportunity map',
      },
      {
        number: '02',
        title: 'STRATEGIZE',
        summary: 'Develop a clear creative and technical direction.',
        detail:
          'Insights crystallize into system architecture, content hierarchy, conversion pathways, and an interaction roadmap built around real business goals.',
        deliverableFocus: 'Information architecture, creative thesis, technology blueprint',
      },
      {
        number: '03',
        title: 'DESIGN',
        summary: 'Create exceptional user experiences and visual systems.',
        detail:
          'Editorial typography, bespoke 3D spatial language, motion choreography, and accessible interface systems unite into prototypes with unmistakable character.',
        deliverableFocus: 'Visual identity, UI/UX design system, interactive 3D motion specs',
      },
      {
        number: '04',
        title: 'DEVELOP',
        summary: 'Transform designs into fully functional digital products.',
        detail:
          'Clean modular engineering across frontend, WebGL/Three.js, backend services, ERP integrations, and AI automation pipelines with strict performance discipline.',
        deliverableFocus: 'Production codebase, API & ERP integration, automated QA',
      },
      {
        number: '05',
        title: 'LAUNCH',
        summary: 'Deploy, test and deliver the finished experience.',
        detail:
          'Cross-device verification, Core Web Vitals optimization, accessibility validation, and zero-downtime deployment ensure a confident public release.',
        deliverableFocus: 'Production rollout, SEO & analytics instrumentation, team handoff',
      },
      {
        number: '06',
        title: 'EVOLVE',
        summary: 'Continuously improve, optimize and scale.',
        detail:
          'Post-launch iteration, conversion refinement, content expansion, and new capability rollouts keep your digital ecosystem ahead of shifting markets.',
        deliverableFocus: 'Performance iteration, growth campaigns, feature scaling',
      },
    ] as ProcessStage[],
  },
  technologies: [
    { name: 'HTML', category: 'Frontend & Spatial', role: 'Semantic document architecture & accessibility' },
    { name: 'CSS', category: 'Frontend & Spatial', role: 'Precision layout, responsive grids & visual polish' },
    { name: 'JavaScript', category: 'Frontend & Spatial', role: 'Interactive browser runtime & state logic' },
    { name: 'TypeScript', category: 'Frontend & Spatial', role: 'Type-safe scalable frontend & backend codebases' },
    { name: 'GSAP', category: 'Frontend & Spatial', role: 'Scroll-driven choreography & precision timelines' },
    { name: 'React', category: 'Frontend & Spatial', role: 'Component-driven interactive web applications' },
    { name: 'Next.js', category: 'Frontend & Spatial', role: 'Full-stack SSR, routing & edge performance' },
    { name: 'Three.js', category: 'Frontend & Spatial', role: 'Real-time 3D scenes, lighting & spatial worlds' },
    { name: 'WebGL', category: 'Frontend & Spatial', role: 'GPU-accelerated custom shaders & particle physics' },
    { name: 'Figma', category: 'Design & AI', role: 'Collaborative UI/UX design systems & prototyping' },
    { name: 'Node.js', category: 'Backend & Data', role: 'Resilient APIs, server integrations & automation' },
    { name: 'WordPress', category: 'Commerce & CMS', role: 'Custom editorial publishing & headless CMS' },
    { name: 'Shopify', category: 'Commerce & CMS', role: 'High-converting custom e-commerce storefronts' },
    { name: 'Firebase', category: 'Backend & Data', role: 'Real-time cloud sync & scalable authentication' },
    { name: 'MongoDB', category: 'Backend & Data', role: 'Flexible document storage for enterprise platforms' },
  ] as TechnologyItem[],
  valueOutcomes: [
    {
      number: '01',
      title: 'Better Digital Presence',
      description:
        'Replace forgettable templates with a distinctive flagship presence that commands authority the moment a visitor arrives.',
    },
    {
      number: '02',
      title: 'Improved User Experience',
      description:
        'Intuitive navigation, fluid motion, and responsive ergonomics reduce friction across every desktop and mobile touchpoint.',
    },
    {
      number: '03',
      title: 'Stronger Brand Identity',
      description:
        'Cohesive visual systems, typography, and motion language make your organization instantly recognizable across channels.',
    },
    {
      number: '04',
      title: 'Business Process Efficiency',
      description:
        'Custom software, ERP unification, and intelligent automation eliminate manual bottlenecks and fragmented spreadsheets.',
    },
    {
      number: '05',
      title: 'Increased Online Visibility',
      description:
        'Technical SEO architecture, structured content, and targeted campaigns connect your brand with high-intent audiences.',
    },
    {
      number: '06',
      title: 'More Effective Digital Communication',
      description:
        'Clear storytelling, sharp video, and purposeful interaction turn complex offerings into compelling narratives.',
    },
  ] as ValueOutcome[],
  contact: {
    headline: "LET'S BUILD SOMETHING UNFORGETTABLE.",
    supporting:
      "Have an idea, a challenge or a vision? Let's turn it into something extraordinary.",
    budgetOptions: [
      'Under $5,000',
      '$5,000 – $15,000',
      '$15,000 – $35,000',
      '$35,000 – $75,000',
      '$75,000+',
      'To be discussed',
    ],
    channels: [
      {
        label: 'Email',
        value: 'xylofydigitalcompany@gmail.com',
        href: 'mailto:xylofydigitalcompany@gmail.com',
      },
      {
        label: 'WhatsApp',
        value: 'Start WhatsApp Conversation',
        href: 'https://wa.me/',
      },
      {
        label: 'LinkedIn',
        value: 'XYLOFY Digital Agency',
        href: 'https://www.linkedin.com',
      },
      {
        label: 'Instagram',
        value: '@xylofydigital',
        href: 'https://www.instagram.com',
      },
      {
        label: 'X / Behance',
        value: 'Studio Showcase',
        href: 'https://www.behance.net',
      },
    ] as ContactChannel[],
  },
};
