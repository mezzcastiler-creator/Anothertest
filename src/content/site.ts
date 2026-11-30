// Every word on the page lives here. The facts come from the existing portfolio
// (https://mezzaninportfolio.netlify.app/), which is the source of truth: nothing
// below adds clients, numbers, qualifications or history that it does not state.

export const PROFILE = {
  name: "Mezzanin",
  alias: "ewod",
  wordmark: "MEZZANIN",
  tagline: "Thoughtful work. Real momentum.",
  status: "Independent support · Open to opportunities",
  location: "Philippines",
  roles: ["Virtual assistant", "Community manager", "Social media manager", "Web3 ambassador"],
  heroLine: "I help ambitious teams stay organized, show up consistently, and build stronger online communities — through thoughtful operations, content, and people-first execution.",
  intro: "Hi, I’m Mezzanin — a multi-skilled operator for growing brands and digital communities.",
  bio: [
    "I work across virtual assistance, community management, social media, and ambassador programs. I help keep day-to-day operations moving, conversations healthy, and content consistent.",
    "From organizing schedules and communication to creating campaign content, welcoming new users, moderating communities, and sharing feedback with project teams, I bring a practical, hands-on approach to the details that make a difference.",
  ],
  belief: "Reliable support is more than completing tasks. It is creating the space for teams to focus on what matters next.",
};

export const STATS = [
  { value: "2,000+", label: "Wowearn users invited" },
  { value: "300+", label: "Dexifier users invited" },
  { value: "2023–25", label: "Wowearn ambassador tenure" },
];

export interface Service {
  num: string;
  area: string;
  title: string;
  short: string;
  text: string;
}

export const SERVICES: Service[] = [
  {
    num: "01",
    area: "Operations",
    title: "Virtual Assistance",
    short: "Calendar, inbox, research and reports.",
    text: "Administrative support, calendar and inbox management, research, file organization, data entry, reports, documentation, and task coordination.",
  },
  {
    num: "02",
    area: "People",
    title: "Community Management",
    short: "Moderation, onboarding and engagement.",
    text: "Daily moderation, member support, onboarding, community engagement, campaign coordination, feedback collection, and clear communication.",
  },
  {
    num: "03",
    area: "Presence",
    title: "Social Media Management",
    short: "Content, design, scheduling and reporting.",
    text: "Content planning, graphic design, copywriting, scheduling, short-form content support, platform management, and performance reporting.",
  },
  {
    num: "04",
    area: "Ambassador",
    title: "Web3 Communities",
    short: "Campaigns, education and user onboarding.",
    text: "Campaigns, education and user onboarding.",
  },
];

export const TOOLS = [
  "Google Workspace", "Gmail", "Google Calendar", "Google Drive", "Google Docs", "Google Sheets", "Google Slides", "Google Forms",
  "Google Analytics", "Notion", "ClickUp", "Asana", "Slack", "Zoom", "Calendly", "Zoho", "Microsoft Office", "WPS Office",
  "Canva", "CapCut", "ChatGPT", "Buffer", "Meta Business Suite",
];

export const PLATFORMS = [
  "Discord", "Telegram", "X", "Instagram", "Facebook", "Messenger", "WhatsApp", "TikTok", "Threads", "LinkedIn",
  "Reddit", "Snapchat", "Medium", "CoinMarketCap",
];

export const WORKFLOW = [
  { num: "01", title: "Plan", text: "Calendar and inbox management, research, content planning, and task coordination." },
  { num: "02", title: "Create", text: "Graphic design, copywriting, short-form content support, and scheduling." },
  { num: "03", title: "Engage", text: "Daily moderation, member support, onboarding, and campaign coordination." },
  { num: "04", title: "Report", text: "Feedback collection, performance reporting, documentation, and clear communication." },
];

export interface Collaboration {
  name: string;
  tags: string;
  highlight: string;
  text: string;
}

export const COLLABORATIONS: Collaboration[] = [
  {
    name: "Wowearn",
    tags: "Ambassador · Community · Growth",
    highlight: "2,000+ invited · Promoted to Gold Ambassador",
    text: "Supported community growth and engagement from 2023–2025. Invited over 2,000 users, created promotional content, supported members as a moderator, and earned promotion to Gold Ambassador.",
  },
  {
    name: "Soil_Farm",
    tags: "Ambassador · RWA · Education",
    highlight: "Ambassador · Content · User onboarding",
    text: "Promoted the project’s real-world asset mission through content, community discussions, and user onboarding, helping explain its approach to connecting traditional assets and DeFi.",
  },
  {
    name: "Dexifier",
    tags: "Content · Moderation · Product feedback",
    highlight: "300+ users invited to swap",
    text: "Contributed as Content Creator and Community Moderator. Invited over 300 users to swap using the aggregator, produced educational content, moderated discussions, and reported bugs and product feedback to the team.",
  },
  {
    name: "LazAI",
    tags: "Ambassador · Content · Community",
    highlight: "Ambassador · Content · Moderation",
    text: "Promoted the project through content and community campaigns, managed discussions and inquiries, supported members, and shared feedback and insights with the team.",
  },
];

/* The curated work samples: five pieces, labelled only with what each image shows.
   `radius`: the rounded corner baked into the file, as a share of its width (masked when shown, never cropped). */
export interface WorkPiece {
  id: string;
  src: string;
  width: number;
  height: number;
  radius: number;
  kind: string;
  title: string;
  note: string;
  alt: string;
}

const BASE = import.meta.env.BASE_URL;

export const WORKS: WorkPiece[] = [
  {
    id: "lazai",
    src: `${BASE}works/lazai-decentralized-intelligence.webp`,
    width: 298, height: 452, radius: 0.03,
    kind: "Campaign graphic · LazAI",
    title: "From centralized control to decentralized intelligence",
    note: "A campaign visual. Its line: “LazAI is building an AI ecosystem where data, models, and rewards belong to everyone.”",
    alt: "LazAI graphic: a humanoid robot beside the line “From centralized control to decentralized intelligence”.",
  },
  {
    id: "dexifier",
    src: `${BASE}works/dexifier-top-five.webp`,
    width: 302, height: 452, radius: 0.03,
    kind: "Educational post · Dexifier",
    title: "Top 5 crypto by market cap to buy on Dexifier",
    note: "An educational post: a ranked list set beside the swap screen.",
    alt: "Dexifier post titled “Top 5 Crypto By Market Cap To Buy On Dexifier”, listing Bitcoin, Ethereum, Tether, XRP and Solana beside a phone showing the swap screen.",
  },
  {
    id: "ocd",
    src: `${BASE}works/ocd-features.webp`,
    width: 297, height: 452, radius: 0.03,
    kind: "Feature explainer · On-Chain Dynamics",
    title: "OCD features",
    note: "A feature explainer that maps the product’s tools as one loop.",
    alt: "Purple infographic titled “On-Chain Dynamics — OCD Features”, with icons connected by arrows in a loop.",
  },
  {
    id: "merch",
    src: `${BASE}works/merch-launch.webp`,
    width: 297, height: 452, radius: 0.03,
    kind: "Announcement graphic",
    title: "Earn merch, available now",
    note: "An announcement built around the product shots: “Brings value to users through innovation and focus.”",
    alt: "Black-and-white merch announcement reading “Earn merch available now”, showing a T-shirt, a beanie and a cap with a green W logo.",
  },
  {
    id: "session",
    src: `${BASE}works/community-session.webp`,
    width: 900, height: 531, radius: 0.11,
    kind: "In person · Community education",
    title: "Building community, in real life",
    note: "Presenting during an in-person community session. Community work also happens through real conversations, education, and showing up for people.",
    alt: "Presenting during an in-person community session, in front of a projected screen.",
  },
];

export const TRAINING = [
  { dates: "Sep 2022 — May 2023", school: "Chaindustry Academy", course: "Community Management" },
  { dates: "May 2023 — Jun 2024", school: "Chaindustry Academy", course: "Social Media Management" },
  { dates: "Jan — Jun 2025", school: "ALX", course: "Virtual Assistant Course" },
  { dates: "Apr — Aug 2025", school: "ALX", course: "Digital Marketing" },
];

export const TESTIMONIALS = [
  {
    quote: "A dedicated Ambassador who consistently went above and beyond — inviting over 2,000 users, creating impactful content, and contributing to the growth and success of the Wowearn community.",
    name: "Avocado",
    role: "Community Manager, Wowearn",
  },
  {
    quote: "Demonstrated strong initiative and creativity, personally onboarding over 300 users, while providing valuable feedback and helping identify bugs that improved the platform.",
    name: "@Mo_Farghaly",
    role: "Dexifier Team",
  },
];

export const CONTACTS = [
  { label: "Email", value: "Eroldfernando012@gmail.com", href: "mailto:Eroldfernando012@gmail.com" },
  { label: "Telegram", value: "@Mezz06", href: "https://t.me/Mezz06" },
  { label: "X / Twitter", value: "@DCAirdrops", href: "https://x.com/DCAirdrops" },
  { label: "Call", value: "+63 927 011 8379", href: "tel:+639270118379" },
];

/* The building: one floor per section, from the lobby up to the roof. */
export const LEVELS = [
  { id: "lobby", mark: "G", name: "Lobby" },
  { id: "about", mark: "M", name: "Mezzanine" },
  { id: "work", mark: "1", name: "Archive" },
  { id: "capabilities", mark: "2", name: "Studio" },
  { id: "workflow", mark: "3", name: "Process" },
  { id: "records", mark: "4", name: "Records" },
  { id: "contact", mark: "R", name: "Rooftop" },
] as const;

export type LevelId = (typeof LEVELS)[number]["id"];
