import { z } from "zod";
import type { ConfirmedRequirement } from "../../../shared/contracts";
import type {
  PrototypeComponentDefinition,
  PrototypeTemplate,
} from "./types";

const emptyConfig = z.object({}).strict();
const safeIds = (ids: readonly string[]) =>
  ids.map((id) => id.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")).join(",");
const requirementText = (requirement: ConfirmedRequirement) =>
  `${requirement.statement} ${requirement.evidence.map((item) => item.quotation).join(" ")}`.toLowerCase();

function sentenceForEvidence(
  sourceText: string,
  requirement: ConfirmedRequirement,
): string {
  const evidence = requirement.evidence.find(
    (item) => {
      const range = item.range;
      return (
        item.sourceType === "client_message" &&
        range !== undefined &&
        Number.isInteger(range.start) &&
        Number.isInteger(range.end) &&
        range.start >= 0 &&
        range.end > range.start &&
        range.end <= sourceText.length &&
        sourceText.slice(range.start, range.end) === item.quotation
      );
    },
  );
  const range = evidence?.range;
  if (!range) return "";

  let start = range.start;
  while (start > 0 && !/[.!?;\r\n]/.test(sourceText[start - 1])) start--;
  let end = range.end;
  while (end < sourceText.length && !/[.!?;\r\n]/.test(sourceText[end])) end++;
  return sourceText.slice(start, end);
}

export const COMPONENT_REGISTRY: readonly PrototypeComponentDefinition[] = [
  {
    id: "homepage",
    label: "Homepage",
    categories: ["page", "deliverable", "project_type"],
    configSchema: emptyConfig,
    matches: (requirement) => {
      const text = requirementText(requirement);
      return (
        /\bhome(?:page|\s+page)\b/i.test(text) ||
        (["deliverable", "project_type"].includes(requirement.category) &&
          /\b(?:website|web\s+site)\b/i.test(text))
      );
    },
    renderHtml: (ids, evidenceIds) =>
      `<section id="homepage" class="hero" data-requirements="${safeIds(ids)}" data-evidence="${safeIds(evidenceIds)}"><p class="sample-label">Sample presentation</p><p class="eyebrow">A preview shaped by confirmed requirements</p><h1>Your next great idea, made tangible.</h1><p class="sample-copy">Sample introduction text. Replace this with client-approved copy.</p></section>`,
  },
  {
    id: "menu",
    label: "Menu",
    categories: ["page", "feature", "deliverable"],
    configSchema: emptyConfig,
    matches: (requirement) =>
      ["page", "feature"].includes(requirement.category) &&
      /\bmenu\b/i.test(requirementText(requirement)),
    renderHtml: (ids, evidenceIds) =>
      `<section id="menu" class="section" data-requirements="${safeIds(ids)}" data-evidence="${safeIds(evidenceIds)}"><p class="sample-label">Sample content · items and prices are placeholders</p><h2>Menu</h2><div class="cards"><article class="card"><span class="sample-label">Sample item</span><h3>House favorite</h3><p class="sample-copy">Description to be provided.</p><strong class="sample-price">Sample price</strong></article><article class="card"><span class="sample-label">Sample item</span><h3>Something seasonal</h3><p class="sample-copy">Description to be provided.</p><strong class="sample-price">Sample price</strong></article></div></section>`,
  },
  {
    id: "gallery",
    label: "Photo gallery",
    categories: ["page", "feature", "deliverable"],
    configSchema: emptyConfig,
    matches: (requirement) =>
      ["page", "feature"].includes(requirement.category) &&
      /\b(?:photo\s+gallery|image\s+gallery|gallery)\b/i.test(requirementText(requirement)),
    renderHtml: (ids, evidenceIds) =>
      `<section id="gallery" class="section" data-requirements="${safeIds(ids)}" data-evidence="${safeIds(evidenceIds)}"><p class="sample-label">Sample image placeholders · no client photos included</p><h2>Gallery</h2><div class="gallery">${[1, 2, 3].map((number) => `<div class="gallery__tile" role="img" aria-label="Sample image placeholder ${number}">Photo ${number}<small>Sample placeholder</small></div>`).join("")}</div></section>`,
  },
  {
    id: "whatsapp-ordering",
    label: "WhatsApp ordering",
    categories: ["integration", "feature"],
    configSchema: emptyConfig,
    matches: (requirement, sourceText) => {
      const text = requirementText(requirement);
      return ["integration", "feature"].includes(requirement.category) &&
        /\bwhats\s?app\b/i.test(text) &&
        /\border(?:s|ed|ing)?\b/i.test(
          sentenceForEvidence(sourceText, requirement),
        );
    },
    renderHtml: (ids, evidenceIds) =>
      `<section id="whatsapp-ordering" class="section section--accent" data-requirements="${safeIds(ids)}" data-evidence="${safeIds(evidenceIds)}"><p class="sample-label">Demonstration interaction · opens WhatsApp</p><h2>Ready to order?</h2><p class="sample-copy">This sample action opens WhatsApp with a generic message. No order is sent from this prototype.</p><a class="button" href="https://wa.me/?text=Hello%2C%20I%27d%20like%20to%20place%20an%20order." target="_blank" rel="noopener noreferrer">Continue in WhatsApp</a></section>`,
  },
  {
    id: "product-catalogue",
    label: "Product catalogue",
    categories: ["page", "feature", "deliverable"],
    configSchema: emptyConfig,
    matches: (requirement) =>
      ["page", "feature", "deliverable"].includes(requirement.category) &&
      /\b(?:product\s+(?:catalog(?:ue|)|listing)|catalog(?:ue|)|products)\b/i.test(requirementText(requirement)),
    renderHtml: (ids, evidenceIds) =>
      `<section id="product-catalogue" class="section" data-requirements="${safeIds(ids)}" data-evidence="${safeIds(evidenceIds)}"><p class="sample-label">Sample products · no prices or inventory supplied</p><h2>Products</h2><div class="cards"><article class="card"><span class="sample-label">Sample product</span><h3>Featured product</h3><p class="sample-copy">Product details to be confirmed.</p></article><article class="card"><span class="sample-label">Sample product</span><h3>Another favorite</h3><p class="sample-copy">Product details to be confirmed.</p></article></div></section>`,
  },
  {
    id: "contact",
    label: "Contact section",
    categories: ["page", "feature", "deliverable"],
    configSchema: emptyConfig,
    matches: (requirement) =>
      ["page", "feature"].includes(requirement.category) &&
      /\bcontact\b/i.test(requirementText(requirement)),
    renderHtml: (ids, evidenceIds) =>
      `<section id="contact" class="section" data-requirements="${safeIds(ids)}" data-evidence="${safeIds(evidenceIds)}"><p class="sample-label">Sample content · client contact details not provided</p><h2>Get in touch</h2><p class="sample-copy">Add confirmed contact details here.</p></section>`,
  },
  {
    id: "contact-form",
    label: "Contact form",
    categories: ["feature"],
    configSchema: emptyConfig,
    matches: (requirement) =>
      requirement.category === "feature" &&
      /\b(?:contact|inquiry|enquiry)\s+form\b/i.test(requirementText(requirement)),
    renderHtml: (ids, evidenceIds) =>
      `<section id="contact-form" class="section" data-requirements="${safeIds(ids)}" data-evidence="${safeIds(evidenceIds)}"><p class="sample-label">Demonstration form · no message is sent or stored</p><h2>Send a message</h2><form class="demo-form"><label>Your name<input name="name" required autocomplete="name"></label><label>Your email<input name="email" type="email" required autocomplete="email"></label><label>Message<textarea name="message" required rows="4"></textarea></label><button class="button" type="submit">Preview form</button><p class="form-status" role="status" aria-live="polite"></p></form></section>`,
  },
];

export const PROTOTYPE_TEMPLATES: readonly PrototypeTemplate[] = [
  {
    id: "bakery",
    label: "Bakery sample palette",
    note: "Sample colors and type; not client-approved.",
    palette: { background: "#fbf6ed", surface: "#fffdf9", text: "#34251d", muted: "#75675d", accent: "#ad593c" },
  },
  {
    id: "restaurant",
    label: "Restaurant sample palette",
    note: "Sample colors and type; not client-approved.",
    palette: { background: "#f7f4ed", surface: "#fffefa", text: "#28251f", muted: "#726d62", accent: "#6d7950" },
  },
  {
    id: "portfolio",
    label: "Portfolio sample palette",
    note: "Sample colors and type; not client-approved.",
    palette: { background: "#f5f5f4", surface: "#ffffff", text: "#202121", muted: "#6c7070", accent: "#5558a6" },
  },
  {
    id: "catalogue",
    label: "Catalogue sample palette",
    note: "Sample colors and type; not client-approved.",
    palette: { background: "#f4f6f7", surface: "#ffffff", text: "#1d2b31", muted: "#64727a", accent: "#27727a" },
  },
  {
    id: "landing",
    label: "Landing page sample palette",
    note: "Sample colors and type; not client-approved.",
    palette: { background: "#f4f3fb", surface: "#ffffff", text: "#27243a", muted: "#706d80", accent: "#6854bf" },
  },
  {
    id: "small-business",
    label: "Small business sample palette",
    note: "Sample colors and type; not client-approved.",
    palette: { background: "#f4f7f4", surface: "#ffffff", text: "#233127", muted: "#69766c", accent: "#3d7755" },
  },
];

export function chooseTemplate(
  requirements: readonly ConfirmedRequirement[],
  sourceText = "",
) {
  const confirmedContent = requirements
    .map((requirement) => requirementText(requirement))
    .join(" ");
  const content = `${confirmedContent} ${sourceText.toLowerCase()}`;
  const id = /\bbakery\b/.test(content)
    ? "bakery"
    : /\b(?:restaurant|cafe|café)\b/.test(content)
      ? "restaurant"
      : /\bportfolio\b/.test(content)
        ? "portfolio"
        : /\b(?:product\s+catalog(?:ue|)|catalog(?:ue|)|products?)\b/.test(content)
          ? "catalogue"
          : /\blanding\s+page\b/.test(content)
            ? "landing"
            : "small-business";
  return PROTOTYPE_TEMPLATES.find((template) => template.id === id)!;
}
