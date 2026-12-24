import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const here = path.dirname(fileURLToPath(import.meta.url));

test("prerender preserves route JSON-LD and emits correct social metadata", () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "devopsminders-seo-"));
  try {
    const scripts = path.join(fixture, "scripts");
    const dist = path.join(fixture, "dist");
    const ssr = path.join(fixture, "dist-ssr");
    for (const dir of [scripts, dist, ssr]) fs.mkdirSync(dir);
    fs.writeFileSync(path.join(fixture, "package.json"), '{"type":"module"}');
    fs.copyFileSync(path.join(here, "prerender.js"), path.join(scripts, "prerender.js"));
    fs.copyFileSync(path.join(here, "..", "index.html"), path.join(dist, "index.html"));

    // A representative React SSR result. The actual application build is
    // exercised separately by npm run build; this fixture isolates prerendering.
    fs.writeFileSync(path.join(ssr, "entry-server.js"), `
      export function render(url) {
        const home = url === "/";
        const article = url.startsWith("/case-studies/");
        const image = article
          ? "https://www.devopsminders.com/assets/case-study.webp"
          : "https://www.devopsminders.com/assets/og-image.png";
        const schema = home ? "FAQPage" : article ? "Article" : null;
        const schemaTag = schema
          ? '<script type="application/ld+json">' +
            JSON.stringify({"@context":"https://schema.org","@type":schema}) +
            '</script>'
          : "";
        return { appHtml:
          '<title>Fixture</title>' +
          '<meta name="description" content="Fixture description"/>' +
          '<link rel="canonical" href="https://www.devopsminders.com' + url + '"/>' +
          '<meta property="og:type" content="' + (article ? "article" : "website") + '"/>' +
          '<meta property="og:image" content="' + image + '"/>' +
          '<meta property="og:url" content="https://www.devopsminders.com' + url + '"/>' +
          schemaTag + '<main><h1>Fixture page</h1></main>'
        };
      }
    `);

    execFileSync(process.execPath, [path.join(scripts, "prerender.js")], { stdio: "pipe" });
    const read = (filename) => fs.readFileSync(path.join(dist, filename), "utf8");
    const home = read("index.html");
    const caseStudy = read("case-studies/bmg.html");
    const service = read("services.html");
    const notFound = read("404.html");

    assert.equal((home.match(/"@type":"FAQPage"/g) || []).length, 1);
    assert.match(home, /<div id="root">[\s\S]*?"@type":"FAQPage"/);
    assert.doesNotMatch(home.split("</head>")[0], /"@type":"FAQPage"/);
    assert.match(home, /property="og:image:width" content="1200"/);
    assert.match(home, /property="og:image:height" content="630"/);
    assert.doesNotMatch(service, /"@type":"FAQPage"/);

    assert.equal((caseStudy.match(/"@type":"Article"/g) || []).length, 1);
    assert.match(caseStudy, /<div id="root">[\s\S]*?"@type":"Article"/);
    assert.match(caseStudy, /property="og:type" content="article"/);
    assert.match(caseStudy, /property="og:image" content="https:\/\/www\.devopsminders\.com\/assets\/case-study\.webp"/);
    assert.doesNotMatch(caseStudy, /property="og:image:(?:width|height)"/);
    assert.match(caseStudy, /rel="canonical" href="https:\/\/www\.devopsminders\.com\/case-studies\/bmg"/);
    assert.match(service, /property="og:type" content="website"/);

    assert.match(notFound, /name="robots" content="noindex, follow"/);
    assert.doesNotMatch(notFound, /rel="canonical"/);
    assert.doesNotMatch(notFound, /property="og:url"/);
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
