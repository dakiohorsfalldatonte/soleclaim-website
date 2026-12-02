// Meet the team. Edit this file to update the page.
//
// To add a photo: put a square image (at least 400 × 400 px) in web/public/team/, e.g. web/public/team/dakio.jpg,
// then set photo: "/team/dakio.jpg" below. Until then, the card shows the person's initials.
// To add a background: write one or two sentences in `bio`. Empty bios are simply not shown.

export type Role = "Design & implementation" | "Research" | "Branding & design";

export type Member = {
  id: string;
  name: string;
  role: Role;
  /** What this person owns on SoleClaim, in one line. */
  focus: string;
  bio?: string;
  photo?: string;
};

export const team: Member[] = [
  {
    id: "dakio",
    name: "Dakio Horsfall-Datonte",
    role: "Design & implementation",
    focus: "Technical design, the smart contract and this website.",
  },
  {
    id: "ouwen",
    name: "Ouwen Zhao",
    role: "Design & implementation",
    focus: "Technical design and implementation.",
  },
  {
    id: "spencer",
    name: "Can Ciloglu (Spencer)",
    role: "Research",
    focus: "Additional research, and the group's first shortlist of venture ideas.",
  },
  {
    id: "maxime",
    name: "Maxime Moscatelli",
    role: "Research",
    focus: "The research dossier: the fraud cases, the market and the competitors.",
    photo: "/team/maxime.jpg",
  },
  {
    id: "pranavi",
    name: "Pranavi",
    role: "Branding & design",
    focus: "The SoleClaim brand: the logo and the look of the pitch deck.",
  },
];

/** First letter of the first and last name: "Dakio Horsfall-Datonte" → "DD", "Pranavi" → "P". */
export const initials = (name: string) => {
  const words = name.replace(/\(.*?\)/g, "").split(/[\s-]+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = words[0]![0]!;
  return (words.length === 1 ? first : first + words[words.length - 1]![0]!).toUpperCase();
};
