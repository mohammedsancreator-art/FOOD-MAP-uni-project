// Trims the prerendered shell: don't make every first visit download the admin / login / restaurant chunks.
import { readFileSync, writeFileSync } from "node:fs";
const f = "dist/client/index.html";
let html = readFileSync(f, "utf8");
const before = html.length;
html = html.replace(/<link rel="modulepreload" href="\/assets\/(?:login|admin|restaurant\._id|FoodMap|MenuPhotos)-[^"]+"\s*\/?>/g, "");
writeFileSync(f, html);
console.log(`postbuild: index.html ${before} -> ${html.length} bytes`);
