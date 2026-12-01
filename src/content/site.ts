import sizes from "./media.json";
import toolData from "./tools.json";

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
  logos: string[]; // tool names, as the portfolio pairs them with this service
  more: string[];
}

export const SERVICES: Service[] = [
  {
    num: "01",
    area: "Operations",
    title: "Virtual Assistance",
    logos: ["Google Calendar", "Gmail", "Notion", "Asana"],
    more: ["Google Calendar", "Gmail", "Google Drive", "Google Sheets", "Notion", "Zoom"],
    short: "Calendar, inbox, research and reports.",
    text: "Administrative support, calendar and inbox management, research, file organization, data entry, reports, documentation, and task coordination.",
  },
  {
    num: "02",
    area: "People",
    title: "Community Management",
    logos: ["Discord", "Telegram", "X", "Reddit"],
    more: ["Discord", "Telegram", "X", "Reddit", "WhatsApp", "Messenger"],
    short: "Moderation, onboarding and engagement.",
    text: "Daily moderation, member support, onboarding, community engagement, campaign coordination, feedback collection, and clear communication.",
  },
  {
    num: "03",
    area: "Presence",
    title: "Social Media Management",
    logos: ["Instagram", "Canva", "CapCut", "TikTok"],
    more: ["Instagram", "TikTok", "Facebook", "LinkedIn", "Canva", "Buffer"],
    short: "Content, design, scheduling and reporting.",
    text: "Content planning, graphic design, copywriting, scheduling, short-form content support, platform management, and performance reporting.",
  },
  {
    num: "04",
    area: "Ambassador",
    title: "Web3 Communities",
    logos: ["X", "Discord", "CoinMarketCap", "Medium"],
    more: ["X", "Discord", "CoinMarketCap", "Medium"],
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
  { num: "01", title: "Plan", text: "Calendar and inbox management, research, content planning, and task coordination.", logos: ["Notion", "Google Calendar", "ClickUp"] },
  { num: "02", title: "Create", text: "Graphic design, copywriting, short-form content support, and scheduling.", logos: ["Canva", "CapCut", "ChatGPT"] },
  { num: "03", title: "Engage", text: "Daily moderation, member support, onboarding, and campaign coordination.", logos: ["Discord", "Telegram", "X"] },
  { num: "04", title: "Report", text: "Feedback collection, performance reporting, documentation, and clear communication.", logos: ["Google Analytics", "Google Sheets", "Google Docs"] },
];

export interface Collaboration {
  name: string;
  category: string;
  tagline: [string, string];
  label: string;
  badge: string;
  logo?: string; // the project's mark, as it appears in the portfolio's own design work
  tags: string;
  highlight: string;
  text: string;
}

export const COLLABORATIONS: Collaboration[] = [
  {
    name: "Wowearn",
    logo: `${import.meta.env.BASE_URL}media/logos/wowearn.webp`,
    category: "Community",
    tagline: ["Grow together.", "Earn trust."],
    label: "Ambassador program",
    badge: "GOLD",
    tags: "Ambassador · Community · Growth",
    highlight: "2,000+ invited · Promoted to Gold Ambassador",
    text: "Supported community growth and engagement from 2023–2025. Invited over 2,000 users, created promotional content, supported members as a moderator, and earned promotion to Gold Ambassador.",
  },
  {
    name: "Soil_Farm",
    category: "RWA",
    tagline: ["Real-world value.", "On-chain vision."],
    label: "Community & education",
    badge: "RWA",
    tags: "Ambassador · RWA · Education",
    highlight: "Ambassador · Content · User onboarding",
    text: "Promoted the project’s real-world asset mission through content, community discussions, and user onboarding, helping explain its approach to connecting traditional assets and DeFi.",
  },
  {
    name: "Dexifier",
    logo: `${import.meta.env.BASE_URL}media/logos/dexifier.webp`,
    category: "Aggregator",
    tagline: ["Swap smarter.", "Move faster."],
    label: "300+ users invited",
    badge: "DEX",
    tags: "Content · Moderation · Product feedback",
    highlight: "300+ users invited to swap",
    text: "Contributed as Content Creator and Community Moderator. Invited over 300 users to swap using the aggregator, produced educational content, moderated discussions, and reported bugs and product feedback to the team.",
  },
  {
    name: "LazAI",
    logo: `${import.meta.env.BASE_URL}media/logos/lazai.webp`,
    category: "AI ecosystem",
    tagline: ["Human ideas.", "AI horizons."],
    label: "Community campaigns",
    badge: "AI",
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
    src: `${BASE}media/designs/lazai-decentralized-intelligence.webp`,
    width: 298, height: 452, radius: 0.03,
    kind: "Campaign graphic · LazAI",
    title: "From centralized control to decentralized intelligence",
    note: "A campaign visual. Its line: “LazAI is building an AI ecosystem where data, models, and rewards belong to everyone.”",
    alt: "LazAI graphic: a humanoid robot beside the line “From centralized control to decentralized intelligence”.",
  },
  {
    id: "dexifier",
    src: `${BASE}media/designs/dexifier-top-five.webp`,
    width: 302, height: 452, radius: 0.03,
    kind: "Educational post · Dexifier",
    title: "Top 5 crypto by market cap to buy on Dexifier",
    note: "An educational post: a ranked list set beside the swap screen.",
    alt: "Dexifier post titled “Top 5 Crypto By Market Cap To Buy On Dexifier”, listing Bitcoin, Ethereum, Tether, XRP and Solana beside a phone showing the swap screen.",
  },
  {
    id: "ocd",
    src: `${BASE}media/designs/ocd-features.webp`,
    width: 297, height: 452, radius: 0.03,
    kind: "Feature explainer · On-Chain Dynamics",
    title: "OCD features",
    note: "A feature explainer that maps the product’s tools as one loop.",
    alt: "Purple infographic titled “On-Chain Dynamics — OCD Features”, with icons connected by arrows in a loop.",
  },
  {
    id: "merch",
    src: `${BASE}media/designs/merch-launch.webp`,
    width: 297, height: 452, radius: 0.03,
    kind: "Announcement graphic",
    title: "Earn merch, available now",
    note: "An announcement built around the product shots: “Brings value to users through innovation and focus.”",
    alt: "Black-and-white merch announcement reading “Earn merch available now”, showing a T-shirt, a beanie and a cap with a green W logo.",
  },
  {
    id: "session",
    src: `${BASE}media/photos/community-session.webp`,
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
  { label: "Email", value: "Eroldfernando012@gmail.com", href: "mailto:Eroldfernando012@gmail.com", logo: "Gmail" },
  { label: "Telegram", value: "@Mezz06", href: "https://t.me/Mezz06", logo: "Telegram" },
  { label: "X / Twitter", value: "@DCAirdrops", href: "https://x.com/DCAirdrops", logo: "X" },
  { label: "Call", value: "+63 927 011 8379", href: "tel:+639270118379", logo: "" },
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

/* ===================================================================== everything else from the portfolio */
// The rest of the portfolio's media, in the groups it shows them in. Titles say only what each image shows.
const SIZES = sizes as Record<string, number[]>;
const media = (path: string, o: { id: string; radius: number; kind: string; title: string; alt: string; note?: string }): WorkPiece => {
  const [width, height] = SIZES[path] ?? [300, 450];
  return { ...o, note: o.note ?? "", src: `${BASE}${path}`, width, height };
};

/** "Content with a point of view": every design piece on the portfolio, in its order. */
export const DESIGNS: WorkPiece[] = [
  media("media/designs/dexifier-teaser.webp", { id: "d-teaser", radius: 0.03, kind: "Teaser · Dexifier", title: "…is Dexifier?", alt: "Dark teaser graphic with a keyboard, a green question mark and the words “is Dexifier?”." }),
  media("media/designs/lazai-decentralized-intelligence.webp", { id: "d-lazai", radius: 0.03, kind: "Campaign graphic · LazAI", title: "From centralized control to decentralized intelligence", alt: "LazAI graphic: a humanoid robot beside the line “From centralized control to decentralized intelligence”." }),
  media("media/designs/ocd-unlock-earning.webp", { id: "d-unlock", radius: 0.03, kind: "Campaign graphic · OCD", title: "Unlock earning", alt: "Navy graphic with a violet coil and large serif lettering beginning “Unlock Earning OCD”." }),
  media("media/designs/merch-launch.webp", { id: "d-merch", radius: 0.03, kind: "Announcement graphic", title: "Earn merch, available now", alt: "Black-and-white merch announcement reading “Earn merch available now”, showing a T-shirt, a beanie and a cap with a green W logo." }),
  media("media/designs/challenge-rewards.webp", { id: "d-challenge", radius: 0.03, kind: "Community campaign", title: "Join the on-going challenge", alt: "A golden trophy wrapped in a red ribbon above the line “Join the on-going challenge and win amazing rewards.”" }),
  media("media/designs/dexifier-made-with-love.webp", { id: "d-love", radius: 0.03, kind: "Social post · Dexifier", title: "Made with love on Dexifier", alt: "A phone showing the Dexifier swap screen, green hearts and the line “Made with Love on Dexifier”, beside large white text about trading." }),
  media("media/designs/protocol-features.webp", { id: "d-protocol", radius: 0.03, kind: "Educational infographic", title: "Liquidity, collateral, governance, decentralization", alt: "Infographic with circular icons and labels for liquidity provision, collateralization, governance and decentralization." }),
  media("media/designs/memers-greeting.webp", { id: "d-memers", radius: 0.03, kind: "Community greeting", title: "Hello, memers", alt: "A playful yellow emoji face with goggle eyes under a large “Hello” greeting on blue." }),
  media("media/designs/dexifier-70-chains.webp", { id: "d-chains", radius: 0.03, kind: "Product post · Dexifier", title: "Trade across 70+ chains", alt: "Dexifier.com graphic: “Trade free across 70+ chains, no logins, best rates”, with a green “Join us” button." }),
  media("media/designs/dexifier-support.webp", { id: "d-support", radius: 0.03, kind: "Community post · Dexifier", title: "24/7 customer support", alt: "“24/7 Customer Support” graphic for Dexifier with Discord and Telegram ticks and two phones showing the community app." }),
  media("media/designs/ocd-features.webp", { id: "d-ocd", radius: 0.03, kind: "Feature explainer · On-Chain Dynamics", title: "OCD features", alt: "Purple infographic titled “On-Chain Dynamics — OCD Features”, with icons connected by arrows in a loop." }),
  media("media/designs/dexifier-goodbye.webp", { id: "d-goodbye", radius: 0.03, kind: "Product post · Dexifier", title: "Say goodbye to the old way", alt: "Black and green Dexifier graphic listing what to say goodbye to, with a large Dexifier logo." }),
  media("media/designs/dexifier-top-five.webp", { id: "d-top5", radius: 0.03, kind: "Educational post · Dexifier", title: "Top 5 crypto by market cap to buy on Dexifier", alt: "Dexifier post titled “Top 5 Crypto By Market Cap To Buy On Dexifier”, listing Bitcoin, Ethereum, Tether, XRP and Solana beside a phone." }),
  media("media/designs/ocd-latest-updates.webp", { id: "d-updates", radius: 0.03, kind: "Update post · On-Chain Dynamics", title: "On-Chain Dynamics — latest updates", alt: "Pale blue update post for On-Chain Dynamics with panels for Sniper, ETH MEV, Flashswap and Development, and a discount note." }),
];

/** The portfolio's boards: the designs, the programmes and the events, each as one composed sheet. */
export const BOARDS: WorkPiece[] = [
  media("media/boards/designs.webp", { id: "b-designs", radius: 0, kind: "Board", title: "Project gallery — designs", alt: "Board titled “Project Gallery — Here are some of the designs I have created”, with fourteen design pieces in two rows." }),
  media("media/boards/programs.webp", { id: "b-programs", radius: 0, kind: "Board", title: "Project gallery — programmes", alt: "Board titled “Project Gallery — Here are some of the brands I have worked with”, with programme messages and a teaching photo." }),
  media("media/boards/events.webp", { id: "b-events", radius: 0, kind: "Board", title: "Project portfolio — events and posts", alt: "Board titled “Project Portfolio”, with three social posts and two photos from in-person community sessions." }),
];

/** "Beyond the screen": evidence from real life, social posts and programme messages. */
export const PROOF = {
  photos: [
    media("media/photos/community-session.webp", { id: "p-teach", radius: 0.11, kind: "In person", title: "Presenting during a community session", alt: "Presenting during an in-person community session, in front of a projected screen." }),
    media("media/photos/group.webp", { id: "p-group", radius: 0.03, kind: "In person", title: "A group photo from a community activity", alt: "Group photo from an in-person community activity." }),
    media("media/photos/presentation.webp", { id: "p-hall", radius: 0.035, kind: "In person", title: "Presenting to a room", alt: "Presentation in front of a room during a community activity." }),
  ],
  posts: [
    media("media/posts/twitter-space.webp", { id: "s-space", radius: 0.02, kind: "Social post", title: "Twitter Space announcement", alt: "Social post announcing a Twitter Space." }),
    media("media/posts/giveaway.webp", { id: "s-giveaway", radius: 0.02, kind: "Social post", title: "Community giveaway", alt: "Social post for a community giveaway." }),
    media("media/posts/airdrop.webp", { id: "s-airdrop", radius: 0.02, kind: "Social post", title: "Airdrop campaign", alt: "Social post announcing an airdrop campaign." }),
  ],
  programs: [
    media("media/programs/ronin-content-creator.webp", { id: "g-ronin", radius: 0.02, kind: "Programme message", title: "Ronin Network content creator program", alt: "Ronin Network content creator program welcome message." }),
    media("media/programs/evoq-ambassador.webp", { id: "g-evoq", radius: 0.02, kind: "Programme message", title: "Evoq ambassador invitation", alt: "Evoq ambassador invitation conversation." }),
    media("media/programs/lunacian-code.webp", { id: "g-lunacian", radius: 0.02, kind: "Programme message", title: "Custom Lunacian Code approved", alt: "Custom Lunacian Code approval email." }),
    media("media/programs/ronin-creator-email.webp", { id: "g-ronin-email", radius: 0.02, kind: "Programme message", title: "Welcome to the Ronin Creator Program", alt: "Ronin Creator Program welcome email." }),
    media("media/programs/wowearn-channel.webp", { id: "g-wowearn", radius: 0.02, kind: "Community", title: "Wowearn community channel", alt: "Wowearn community channel screenshot." }),
    media("media/programs/lazai-ambassador.webp", { id: "g-lazai", radius: 0.02, kind: "Programme message", title: "Selected for the LazAI Ambassador Program", alt: "LazAI Ambassador Program selection message." }),
  ],
};

export const PROOF_COPY = {
  eyebrow: "Proof in practice",
  title: ["Beyond", "the screen."],
  lede: "Community work also happens through real conversations, education, and showing up for people.",
  photos: { title: "Building community, in real life.", text: "Selected evidence from creator and ambassador programs, community participation, and in-person teaching activities." },
  posts: { title: "Showing up for the work.", text: "Campaign activity, social posts, and event participation that support ongoing community awareness and engagement." },
  programs: { title: "Creator & ambassador programs.", text: "Swipe through selected program messages and community screenshots." },
};

/** Every media item, by id (the lightbox finds any of them). */
export const ALL_MEDIA: WorkPiece[] = [...WORKS, ...DESIGNS, ...BOARDS, ...PROOF.photos, ...PROOF.posts, ...PROOF.programs];

/** The 37 tools and platforms, with the logos and colours the portfolio shows them in. */
export interface Tool {
  name: string;
  group: "tool" | "platform";
  bg: string | null;
  edge: string | null;
  fg: string | null;
  img?: string;
  svg?: { viewBox: string; paths: string[] };
}
export const TOOLKIT = (toolData as Tool[]).map((t) => ({ ...t, img: t.img ? `${BASE}${t.img}` : undefined }));
export const TOOLKIT_COPY = {
  eyebrow: "The toolkit",
  title: ["My digital", "universe."],
  lede: "The tools and platforms I work with to plan, create, communicate, organize, and measure. Spin it, tap it, explore it.",
  note: "Specific tool use depends on project requirements. Brand logos belong to their respective owners.",
};

/** The running lines of the portfolio. */
export const MARQUEE = ["Virtual assistance", "Community management", "Social media execution", "Web3 communities", "Content operations"];
export const CALENDAR = ["Wowearn", "Soil_Farm", "Dexifier", "LazAI"];

/** The little scenes inside each service card. */
export const TODAY = [
  { task: "Sort the inbox", time: "09:00" },
  { task: "Confirm calendar", time: "10:30" },
  { task: "Organize files", time: "13:00" },
  { task: "Send the report", time: "16:00" },
];
export const CHAT = [
  { who: "in", mark: "✳", text: "A new member joined" },
  { who: "out", text: "Welcome! Here is how to get started 👋" },
  { who: "in", mark: "?", text: "Where do I send feedback?" },
  { who: "out", text: "Right here. I’ll pass it to the team ✓" },
];

/** "Tell me what you need": the message is written from what the visitor picks. */
export const COMPOSER = {
  title: "Tell me what you need.",
  text: "Pick one or more, add a note, then send. Your message is written for you.",
  options: ["Virtual assistance", "Community management", "Social media", "Web3 community", "Something else"],
  marquee: ["Start a project", "Say hello"],
};

/** A tool by name (for the logo rows next to the services, the workflow steps and the contacts). */
export const toolByName = (name: string) => TOOLKIT.find((t) => t.name === name);
