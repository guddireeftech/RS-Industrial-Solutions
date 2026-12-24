const fs = require("fs");
const path = require("path");
const site = path.join(__dirname, "..", "www.swiftpack.in");
const root = path.join(__dirname, "..");
const pages = fs.readdirSync(site).filter((f) => f.endsWith(".html"));
let broken = [];
for (const f of pages) {
  const html = fs.readFileSync(path.join(site, f), "utf8");
  const refs = [...html.matchAll(/(?:href|src)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  for (const r of refs) {
    if (/^(https?:|mailto:|tel:|#|javascript:|data:)/i.test(r)) continue;
    const clean = r.split("#")[0].split("?")[0];
    if (!clean) continue;
    let decoded;
    try { decoded = decodeURIComponent(clean); } catch (e) { decoded = clean; }
    const full = path.join(site, decoded);
    // legacy pages sometimes reference ../sibling-mirror folders
    const alt = path.join(root, decoded.replace(/^\.\.\//, ""));
    if (!fs.existsSync(full) && !fs.existsSync(alt)) broken.push(f + " -> " + r);
  }
}
console.log("pages:", pages.length, "broken refs:", broken.length);
for (const b of [...new Set(broken)].slice(0, 60)) console.log(" ", b);
