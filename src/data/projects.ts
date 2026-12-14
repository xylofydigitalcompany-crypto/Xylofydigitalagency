export interface PortfolioProject {
  id: string;
  name: string;
  category: string;
  description: string;
  coverImage: string;
  screenshots: string[];
  websiteUrl: string;
  videoPreviewUrl?: string;
  technologies: string[];
  featured: boolean;
  /**
   * Set to false when replacing a studio showcase template with a real client URL & live assets.
   */
  isStudioConcept?: boolean;
  architectureNotes: string;
}

/**
 * CENTRALIZED PORTFOLIO REGISTRY
 * Add, reorder, or replace project objects below without modifying any 3D or animation code.
 * Every new entry automatically renders as a new interactive 3D panel in the spatial gallery.
 */
export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'meridian-treasury-ui',
    name: 'Institutional Treasury Platform',
    category: 'Custom Software · UI/UX Design',
    description:
      'A high-contrast dark financial workspace concept engineered for institutional liquidity monitoring, portfolio allocation visibility, and multi-market executive reporting.',
    coverImage: '/src/assets/images/portfolio_fintech_platform_1797281212563.jpg',
    screenshots: [
      '/src/assets/images/portfolio_fintech_platform_1797281212563.jpg',
      '/src/assets/images/portfolio_ai_workspace_1797281215031.jpg',
    ],
    websiteUrl: '',
    technologies: ['React', 'TypeScript', 'Node.js', 'Tailwind CSS', 'Data Visualization'],
    featured: true,
    isStudioConcept: true,
    architectureNotes:
      'Studio Showcase Template — Replace websiteUrl, coverImage, and description in src/data/projects.ts with your live project details.',
  },
  {
    id: 'arquitect-atelier-commerce',
    name: 'Arquitect Luxury Storefront',
    category: 'E-Commerce Development · Branding',
    description:
      'An editorial luxury retail experience pairing architectural timepiece photography with refined typographic hierarchy, fluid product discovery, and tactile merchandising.',
    coverImage: '/src/assets/images/portfolio_luxury_commerce_1797281214423.jpg',
    screenshots: [
      '/src/assets/images/portfolio_luxury_commerce_1797281214423.jpg',
      '/src/assets/images/portfolio_media_studio_1797281213763.jpg',
    ],
    websiteUrl: '',
    technologies: ['Next.js', 'Shopify', 'Editorial Grid', 'SEO Architecture', 'Figma'],
    featured: true,
    isStudioConcept: true,
    architectureNotes:
      'Studio Showcase Template — Ready for live Shopify or headless commerce URL linking.',
  },
  {
    id: 'aethelred-ops-suite',
    name: 'Aethelred ERP & AI Orchestrator',
    category: 'ERP Solutions · AI Automation',
    description:
      'An integrated operations command environment connecting data ingestion, AI analysis nodes, and automated ERP synchronization into one calm visual canvas.',
    coverImage: '/src/assets/images/portfolio_ai_workspace_1797281215031.jpg',
    screenshots: [
      '/src/assets/images/portfolio_ai_workspace_1797281215031.jpg',
      '/src/assets/images/portfolio_fintech_platform_1797281212563.jpg',
    ],
    websiteUrl: '',
    technologies: ['React', 'Node.js', 'MongoDB', 'AI Automation', 'Workflow Graph'],
    featured: true,
    isStudioConcept: true,
    architectureNotes:
      'Studio Showcase Template — Demonstrates ERP & AI orchestration UI architecture.',
  },
  {
    id: 'aether-ev-experience',
    name: 'EV1 Spatial Mobility Showcase',
    category: 'Website Design · Three.js & WebGL',
    description:
      'An interactive 3D flagship web experience exploring aerodynamic form, surface finishes, and kinetic storytelling inside a moody obsidian-and-emerald environment.',
    coverImage: '/src/assets/images/portfolio_spatial_brand_1797281213175.jpg',
    screenshots: [
      '/src/assets/images/portfolio_spatial_brand_1797281213175.jpg',
      '/src/assets/images/portfolio_media_studio_1797281213763.jpg',
    ],
    websiteUrl: '',
    technologies: ['Three.js', 'WebGL', 'GSAP', 'React', 'Custom Shaders'],
    featured: true,
    isStudioConcept: true,
    architectureNotes:
      'Studio Showcase Template — Built for interactive 3D flagship launches.',
  },
  {
    id: 'synapse-motion-studio',
    name: 'Synapse Motion & Film Flagship',
    category: 'Branding · Video & Motion Graphics',
    description:
      'A widescreen dark editorial showcase built for motion directors and production houses, balancing bold typographic cadence with brutalist architectural imagery.',
    coverImage: '/src/assets/images/portfolio_media_studio_1797281213763.jpg',
    screenshots: [
      '/src/assets/images/portfolio_media_studio_1797281213763.jpg',
      '/src/assets/images/portfolio_luxury_commerce_1797281214423.jpg',
    ],
    websiteUrl: '',
    technologies: ['Next.js', 'GSAP Motion', 'Adobe Creative Suite', 'Content Architecture'],
    featured: false,
    isStudioConcept: true,
    architectureNotes:
      'Studio Showcase Template — Supports optional videoPreviewUrl alongside still frames.',
  },
];
