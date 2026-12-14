export type ServiceGeometryType =
  | 'browserPrism'
  | 'layeredGrid'
  | 'facetedVault'
  | 'interlockedCore'
  | 'modularStack'
  | 'signalBeacon'
  | 'lensAperture'
  | 'orbitalNodes'
  | 'editorialFrame'
  | 'kineticRibbon'
  | 'monolithCrest'
  | 'neuralLattice';

export interface ServiceItem {
  id: string;
  index: string;
  title: string;
  shortLabel: string;
  category: string;
  summary: string;
  description: string;
  included: string[];
  capabilities: string[];
  relatedProjectId: string;
  geometryType: ServiceGeometryType;
}

export const SERVICES: ServiceItem[] = [
  {
    id: 'website-design-development',
    index: '01',
    title: 'Website Design & Development',
    shortLabel: 'Websites',
    category: 'Digital Flagships',
    summary: 'Custom architectural websites engineered for speed, interaction, and authority.',
    description:
      'We craft flagship websites and interactive web experiences from the ground up—combining editorial typography, bespoke WebGL/3D scenes, and resilient full-stack engineering without off-the-shelf templates.',
    included: [
      'Bespoke visual & interactive direction',
      'Responsive frontend & headless CMS setup',
      'WebGL / 3D spatial micro-interactions',
      'Core Web Vitals & accessibility optimization',
    ],
    capabilities: ['React & Next.js', 'Three.js / WebGL', 'GSAP Motion', 'Custom WordPress'],
    relatedProjectId: 'aether-ev-experience',
    geometryType: 'browserPrism',
  },
  {
    id: 'ui-ux-design',
    index: '02',
    title: 'UI/UX Design',
    shortLabel: 'UI/UX Design',
    category: 'Product Experience',
    summary: 'Human-centered interface systems and intuitive journeys shaped by research.',
    description:
      'Every click, scroll, and transition is mapped to clarify complexity. We design scalable component libraries, interactive prototypes, and high-contrast interfaces across web and mobile products.',
    included: [
      'User flow & information architecture mapping',
      'Interactive Figma prototypes & motion specs',
      'Scalable multi-platform design systems',
      'Usability testing & WCAG accessibility audits',
    ],
    capabilities: ['Design Systems', 'Wireframing', 'Interaction Design', 'Prototyping'],
    relatedProjectId: 'meridian-treasury-ui',
    geometryType: 'layeredGrid',
  },
  {
    id: 'ecommerce-development',
    index: '03',
    title: 'E-Commerce Development',
    shortLabel: 'E-Commerce',
    category: 'Digital Commerce',
    summary: 'High-converting online storefronts built for brand prestige and effortless checkout.',
    description:
      'From editorial luxury flagships to multi-region retail catalogs, we architect fast, reliable e-commerce platforms with custom merchandising, seamless payment flows, and inventory synchronization.',
    included: [
      'Custom storefront architecture & theme engineering',
      'Streamlined cart, checkout & payment integration',
      'Product filtering, variants & inventory sync',
      'Conversion-focused product storytelling',
    ],
    capabilities: ['Shopify Plus', 'Headless Commerce', 'Payment Gateways', 'Catalog Architecture'],
    relatedProjectId: 'arquitect-atelier-commerce',
    geometryType: 'facetedVault',
  },
  {
    id: 'custom-software-development',
    index: '04',
    title: 'Custom Software Development',
    shortLabel: 'Custom Software',
    category: 'Engineering',
    summary: 'Tailored web applications, internal platforms, and APIs built around your operations.',
    description:
      'When off-the-shelf tools force compromises, we engineer custom software tailored precisely to your business logic—secure, maintainable, and ready to scale as your organization grows.',
    included: [
      'Full-stack web application architecture',
      'REST & real-time API integrations',
      'Role-based access & secure authentication',
      'Cloud deployment & automated testing',
    ],
    capabilities: ['TypeScript', 'Node.js', 'React', 'MongoDB & Firebase'],
    relatedProjectId: 'aethelred-ops-suite',
    geometryType: 'interlockedCore',
  },
  {
    id: 'erp-business-management',
    index: '05',
    title: 'ERP & Business Management Solutions',
    shortLabel: 'ERP Solutions',
    category: 'Enterprise Systems',
    summary: 'Unified operational software connecting finance, inventory, HR, and workflows.',
    description:
      'We consolidate fragmented spreadsheets and disconnected tools into clear, centralized ERP and business management dashboards that give leadership real-time operational visibility.',
    included: [
      'Custom module planning (CRM, inventory, billing)',
      'Legacy data migration & system unification',
      'Department-specific permissions & reporting',
      'Ongoing maintenance & workflow expansion',
    ],
    capabilities: ['ERP Architecture', 'Workflow Engines', 'Data Pipelines', 'Role Management'],
    relatedProjectId: 'aethelred-ops-suite',
    geometryType: 'modularStack',
  },
  {
    id: 'digital-marketing',
    index: '06',
    title: 'Digital Marketing',
    shortLabel: 'Digital Marketing',
    category: 'Growth Strategy',
    summary: 'Integrated multi-channel campaigns designed to turn attention into qualified demand.',
    description:
      'We align creative messaging, landing experience, and performance media so every campaign drives measurable engagement and reinforces your brand positioning.',
    included: [
      'Go-to-market & funnel strategy',
      'Paid search & targeted campaign execution',
      'Conversion-focused landing pages',
      'Transparent attribution & campaign refinement',
    ],
    capabilities: ['Campaign Strategy', 'Performance Media', 'Conversion Rate Optimization', 'Analytics'],
    relatedProjectId: 'arquitect-atelier-commerce',
    geometryType: 'signalBeacon',
  },
  {
    id: 'search-engine-optimization',
    index: '07',
    title: 'Search Engine Optimization (SEO)',
    shortLabel: 'SEO',
    category: 'Organic Visibility',
    summary: 'Technical architecture and search-led content engineered for sustainable organic reach.',
    description:
      'We build search equity from the codebase up—clean semantic markup, structured schema data, page-speed excellence, and strategic editorial content targeting high-intent queries.',
    included: [
      'Comprehensive technical & crawlability audit',
      'On-page semantics & Schema.org structured data',
      'Search intent research & content architecture',
      'Ongoing ranking & organic health monitoring',
    ],
    capabilities: ['Technical SEO', 'Structured Data', 'Core Web Vitals', 'Search Architecture'],
    relatedProjectId: 'meridian-treasury-ui',
    geometryType: 'lensAperture',
  },
  {
    id: 'social-media-marketing',
    index: '08',
    title: 'Social Media Marketing',
    shortLabel: 'Social Media',
    category: 'Audience & Community',
    summary: 'Consistent, brand-native social ecosystems that build genuine audience momentum.',
    description:
      'We shape distinct social voices, visual content calendars, and platform-native campaigns across LinkedIn, Instagram, and emerging channels so your brand stays memorable and relevant.',
    included: [
      'Channel strategy & visual identity adaptation',
      'Editorial content calendars & creative direction',
      'Campaign amplification & audience targeting',
      'Engagement analysis & creative iteration',
    ],
    capabilities: ['Channel Strategy', 'Visual Storytelling', 'Paid Social', 'Community Growth'],
    relatedProjectId: 'synapse-motion-studio',
    geometryType: 'orbitalNodes',
  },
  {
    id: 'content-creation',
    index: '09',
    title: 'Content Creation',
    shortLabel: 'Content Creation',
    category: 'Editorial & Visual',
    summary: 'Compelling copywriting, campaign visuals, and product narratives crafted with precision.',
    description:
      'Great design needs sharp language and distinctive visual assets. We produce brand copy, launch storytelling, campaign photography direction, and modular digital content.',
    included: [
      'Brand messaging & website copywriting',
      'Campaign visual concepts & art direction',
      'Social & digital asset production suites',
      'Editorial storytelling for launches & case studies',
    ],
    capabilities: ['Copywriting', 'Art Direction', 'Campaign Assets', 'Brand Storytelling'],
    relatedProjectId: 'synapse-motion-studio',
    geometryType: 'editorialFrame',
  },
  {
    id: 'video-editing-motion-graphics',
    index: '10',
    title: 'Video Editing & Motion Graphics',
    shortLabel: 'Video & Motion',
    category: 'Kinetic Storytelling',
    summary: 'Cinematic edits, 3D motion sequences, and UI product reels that command attention.',
    description:
      'We transform raw footage and product interfaces into crisp, rhythmically paced motion stories—from brand films and launch trailers to sleek 3D product animations.',
    included: [
      'Commercial & brand film editing',
      '2D/3D motion graphics & kinetic typography',
      'Product walkthroughs & UI reveal reels',
      'Multi-aspect formatting for web & social',
    ],
    capabilities: ['Motion Design', 'Color Grading', '3D Title Sequences', 'Sound Pacing'],
    relatedProjectId: 'synapse-motion-studio',
    geometryType: 'kineticRibbon',
  },
  {
    id: 'branding-graphic-design',
    index: '11',
    title: 'Branding & Graphic Design',
    shortLabel: 'Branding',
    category: 'Visual Identity',
    summary: 'Distinctive visual identities, typographic systems, and comprehensive brand guidelines.',
    description:
      'We build enduring brand architectures—custom wordmarks, color worlds, editorial layouts, and practical brand books that empower teams to communicate with total consistency.',
    included: [
      'Logo systems & custom brand marks',
      'Typography, color & grid direction',
      'Digital & print collateral systems',
      'Comprehensive brand usage guidelines',
    ],
    capabilities: ['Identity Systems', 'Art Direction', 'Typography', 'Brand Guidelines'],
    relatedProjectId: 'aether-ev-experience',
    geometryType: 'monolithCrest',
  },
  {
    id: 'ai-solutions-automation',
    index: '12',
    title: 'AI Solutions & Automation',
    shortLabel: 'AI Automation',
    category: 'Intelligent Systems',
    summary: 'Practical AI workflows, intelligent assistants, and automated operational pipelines.',
    description:
      'We integrate modern AI capabilities directly into your products and internal workflows—automating repetitive triage, document synthesis, customer routing, and data enrichment safely.',
    included: [
      'Workflow automation audit & opportunity design',
      'Custom LLM integrations & knowledge pipelines',
      'Automated CRM, ERP & support triggers',
      'Guardrails, evaluation & human-in-the-loop controls',
    ],
    capabilities: ['Workflow Automation', 'LLM Integration', 'Data Synthesis', 'API Orchestration'],
    relatedProjectId: 'aethelred-ops-suite',
    geometryType: 'neuralLattice',
  },
];
