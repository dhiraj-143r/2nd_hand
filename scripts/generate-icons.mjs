/**
 * Generate PNG icons for PWA from inline SVG.
 * Run: node scripts/generate-icons.mjs
 */
import { writeFileSync } from "fs";

// Simple approach: create a minimal PNG with the CampusKart logo
// For production, replace these with your actual designed icons
// For now, we'll copy the SVG and note that browsers also accept SVG icons

const sizes = [192, 512];

for (const size of sizes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="64" fill="#09090b"/>
  <g transform="translate(90, 100) scale(3.2)">
    <path fill="#22c55e" d="M15,25 L25,25 L40,70 L80,70 L90,35 L30,35 L30,40 L83,40 L76,65 L44,65 L34,20 L15,20 Z"/>
    <circle cx="48" cy="78" r="5" fill="#22c55e"/>
    <circle cx="72" cy="78" r="5" fill="#22c55e"/>
    <path fill="#ffffff" d="M50,42 L50,62 L55,62 L55,54 L58,51 L64,62 L70,62 L62,48 L69,42 L63,42 L55,50 L55,42 Z"/>
  </g>
</svg>`;
  
  writeFileSync(`public/icons/icon-${size}.svg`, svg);
  console.log(`✓ Generated icon-${size}.svg`);
}

console.log("\nNote: For production Play Store, replace these with proper rasterized PNGs.");
console.log("You can use https://maskable.app/editor to create perfect maskable icons.");
