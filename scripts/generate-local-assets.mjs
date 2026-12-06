import fs from "node:fs";
import path from "node:path";

const publicDir = path.resolve("apps/web/public/images");
const brandDir = path.join(publicDir, "brand");
const menuDir = path.join(publicDir, "menu");
fs.mkdirSync(brandDir, { recursive: true });
fs.mkdirSync(menuDir, { recursive: true });

const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect width="128" height="128" rx="28" fill="#9A3412"/>
  <circle cx="64" cy="64" r="46" fill="#FFF7ED" fill-opacity="0.14" stroke="#FDBA74" stroke-width="2.5"/>
  <path d="M36 74C36 58 49 46 64 46C79 46 92 58 92 74H36Z" fill="#FED7AA"/>
  <rect x="30" y="76" width="68" height="8" rx="4" fill="#FDBA74"/>
  <circle cx="64" cy="39" r="5" fill="#FDBA74"/>
  <path d="M44 92H84" stroke="#FFF7ED" stroke-width="3" stroke-linecap="round"/>
  <text x="64" y="110" text-anchor="middle" font-family="Georgia, serif" font-size="13" font-weight="bold" fill="#FFF7ED">SWAAD HOUSE</text>
</svg>`;

const coverSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 420" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="420" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#431407"/>
      <stop offset="55%" stop-color="#7C2D12"/>
      <stop offset="100%" stop-color="#9A3412"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="420" fill="url(#bg)"/>
  <circle cx="1020" cy="110" r="190" fill="#FDBA74" fill-opacity="0.08"/>
  <circle cx="180" cy="360" r="220" fill="#FED7AA" fill-opacity="0.06"/>
  <path d="M0 330 Q300 260 600 320 T1200 290 L1200 420 L0 420 Z" fill="#290D04" fill-opacity="0.38"/>
  <g opacity="0.22" stroke="#FED7AA" stroke-width="1.5">
    <circle cx="960" cy="210" r="88"/>
    <circle cx="960" cy="210" r="64"/>
    <circle cx="960" cy="210" r="36"/>
  </g>
</svg>`;

fs.writeFileSync(path.join(brandDir, "swaad-house-logo.svg"), logoSvg, "utf8");
fs.writeFileSync(path.join(brandDir, "swaad-house-cover.svg"), coverSvg, "utf8");

const dishes = [
  {
    file: "palak-chaat.svg",
    title: "Palak Patta Chaat",
    accent: "#15803D",
    secondary: "#EA580C",
    bowl: "#FEF3C7",
  },
  {
    file: "paneer-tikka.svg",
    title: "Tandoori Paneer Tikka",
    accent: "#C2410C",
    secondary: "#F59E0B",
    bowl: "#FFF7ED",
  },
  {
    file: "chicken-seekh.svg",
    title: "Bhatti Chicken Seekh",
    accent: "#991B1B",
    secondary: "#D97706",
    bowl: "#FEF2F2",
  },
  {
    file: "butter-chicken.svg",
    title: "Old Delhi Butter Chicken",
    accent: "#B45309",
    secondary: "#DC2626",
    bowl: "#FFFBEB",
  },
  {
    file: "dal-makhani.svg",
    title: "24-Hr Dal Makhani",
    accent: "#7C2D12",
    secondary: "#FBBF24",
    bowl: "#FFF7ED",
  },
  {
    file: "paneer-lababdar.svg",
    title: "Jain Paneer Lababdar",
    accent: "#D97706",
    secondary: "#16A34A",
    bowl: "#FEFCE8",
  },
  {
    file: "prawn-moilee.svg",
    title: "Konkan Prawn Moilee",
    accent: "#CA8A04",
    secondary: "#15803D",
    bowl: "#FFFBEB",
  },
  {
    file: "garlic-naan.svg",
    title: "Garlic Butter Naan",
    accent: "#A16207",
    secondary: "#16A34A",
    bowl: "#FEF3C7",
  },
  {
    file: "veg-biryani.svg",
    title: "Subz Dum Biryani",
    accent: "#B45309",
    secondary: "#047857",
    bowl: "#FFF7ED",
  },
  {
    file: "mango-lassi.svg",
    title: "Kesar Mango Lassi",
    accent: "#D97706",
    secondary: "#F59E0B",
    bowl: "#FEF9C3",
  },
  {
    file: "kokum-cooler.svg",
    title: "Kokum Cumin Cooler",
    accent: "#9F1239",
    secondary: "#F43F5E",
    bowl: "#FFF1F2",
  },
  {
    file: "gulab-jamun.svg",
    title: "Gulab Jamun Rabri",
    accent: "#9A3412",
    secondary: "#F59E0B",
    bowl: "#FFFBEB",
  },
];

for (const d of dishes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280" fill="none">
  <rect width="400" height="280" rx="20" fill="${d.bowl}"/>
  <circle cx="330" cy="52" r="70" fill="${d.accent}" fill-opacity="0.08"/>
  <circle cx="70" cy="240" r="85" fill="${d.secondary}" fill-opacity="0.09"/>
  <ellipse cx="200" cy="152" rx="108" ry="62" fill="#FFFFFF" stroke="${d.accent}" stroke-opacity="0.28" stroke-width="3"/>
  <ellipse cx="200" cy="144" rx="86" ry="44" fill="${d.accent}" fill-opacity="0.86"/>
  <circle cx="172" cy="136" r="14" fill="${d.secondary}" fill-opacity="0.88"/>
  <circle cx="212" cy="148" r="16" fill="#FDE68A" fill-opacity="0.92"/>
  <circle cx="236" cy="130" r="10" fill="#BBF7D0" fill-opacity="0.9"/>
  <path d="M164 114 Q170 100 162 88" stroke="${d.accent}" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M200 108 Q206 94 198 82" stroke="${d.accent}" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M234 114 Q240 100 232 88" stroke="${d.accent}" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round"/>
  <text x="200" y="246" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#44403C">${d.title}</text>
</svg>`;
  fs.writeFileSync(path.join(menuDir, d.file), svg, "utf8");
}

console.info("Generated local SwaadSetu brand & menu SVG assets.");
