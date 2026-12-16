import fs from "node:fs/promises";
import path from "node:path";
import postcss from "postcss";
import selectorParser from "postcss-selector-parser";

export async function firstViewStyles(template, dist) {
  const link = template.match(/<link rel="stylesheet"[^>]*href="(\/assets\/index-[^"]+\.css)"[^>]*>/);
  if (!link) throw new Error("Missing client stylesheet");
  const source = postcss.parse(await fs.readFile(path.join(dist, link[1]), "utf8"));
  const bodyFont = source.toString().match(/url\((["']?)(\/assets\/outfit-latin[^)'" ]+\.woff2)\1\)/)?.[2];
  const selectors = new Map();
  source.walkRules(rule => {
    if (rule.parent.type === "atrule" && rule.parent.name.includes("keyframes")) return;
    const alternatives = [];
    selectorParser(root => root.each(selector => {
      const classes = [];
      selector.walkClasses(node => { classes.push(node.value); });
      alternatives.push(classes);
    })).processSync(rule.selector);
    selectors.set(rule.selector, alternatives);
  });
  return (html, markup, route, routeCss = "") => {
    const firstSection = markup.indexOf("</section>");
    if (firstSection === -1) return html;
    const sticky = markup.lastIndexOf('class="fixed bottom-0');
    // Short service headers can leave the introduction in the first viewport.
    const nextSection = route.startsWith("/services/") ? markup.indexOf("</section>", firstSection + 10) : -1;
    const firstView = markup.slice(0, Math.max(firstSection, nextSection) + 10) + (sticky < 0 ? "" : markup.slice(sticky));
    const classes = new Set([...firstView.matchAll(/\bclass="([^"]+)"/g)].flatMap(match => match[1].split(/\s+/)));
    const critical = source.clone();
    critical.walkRules(rule => {
      const alternatives = selectors.get(rule.selector);
      if (alternatives && !alternatives.some(group => group.every(name => classes.has(name)))) rule.remove();
    });
    critical.walkAtRules(rule => {
      if (rule.name.includes("keyframes") && !/^(pulse|spin)$/.test(rule.params)) rule.remove();
    });
    critical.walkAtRules(rule => { if (rule.nodes?.length === 0) rule.remove(); });
    const fontHint = bodyFont ? `<link data-gcp-body-font rel="preload" as="font" type="font/woff2" crossorigin href="${bodyFont}">` : "";
    const sheet = link[0].replace('rel="stylesheet"', 'rel="stylesheet" data-gcp-full-css media="print" onload="this.media=\'all\'"');
    const fallback = route === "/" ? '<script>if(location.pathname.replace(/\\/+$/,"")!=="")document.querySelector("[data-gcp-full-css]").media="all";</script>' : "";
    return html.replace(link[0], () => fontHint + '<style data-gcp-first-view>' + critical.toString() + routeCss + '</style>' + sheet + fallback + '<noscript>' + link[0] + '</noscript>');
  };
}
