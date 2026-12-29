import type {
  ConfirmedRequirement,
  Requirement,
} from "../../../shared/contracts";
import { chooseTemplate, COMPONENT_REGISTRY, PROTOTYPE_TEMPLATES } from "./registry";
import type {
  MappedPrototypeComponent,
  PrototypeTemplate,
  PrototypeTemplateId,
} from "./types";

export function mapConfirmedRequirements(
  requirements: readonly Requirement[],
  sourceText = "",
): MappedPrototypeComponent[] {
  const confirmed = requirements.filter(
    (requirement): requirement is ConfirmedRequirement =>
      requirement.status === "confirmed",
  );

  return COMPONENT_REGISTRY.flatMap((definition) => {
    definition.configSchema.parse({});
    const matches = confirmed.filter(
      (requirement) =>
        definition.categories.includes(requirement.category) &&
        definition.matches(requirement, sourceText),
    );
    if (!matches.length) return [];
    return [
      {
        definition,
        requirementIds: matches.map((requirement) => requirement.id),
        requirements: matches,
      },
    ];
  });
}

export function selectPrototypeTemplate(
  requirements: readonly ConfirmedRequirement[],
  sourceText = "",
  templateId?: PrototypeTemplateId,
): PrototypeTemplate {
  if (templateId) {
    const selected = PROTOTYPE_TEMPLATES.find(
      (template) => template.id === templateId,
    );
    if (!selected) throw new Error("Unsupported prototype template.");
    return selected;
  }
  return chooseTemplate(requirements, sourceText);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function styles(template: PrototypeTemplate): string {
  const { background, surface, text, muted, accent } = template.palette;
  return `
:root{color-scheme:light;--bg:${background};--surface:${surface};--ink:${text};--muted:${muted};--accent:${accent};font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink)}a{color:inherit}button,input,textarea{font:inherit}
.site-header{position:sticky;z-index:3;top:0;display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem max(1.25rem,calc((100vw - 72rem)/2));background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid color-mix(in srgb,var(--ink) 10%,transparent)}
.brand{font-weight:750;text-decoration:none}.navigation{display:flex;align-items:center;gap:1.15rem}.navigation a{text-decoration:none;color:var(--muted);font-size:.88rem}.navigation a:hover{color:var(--accent)}.nav-toggle{display:none;border:1px solid color-mix(in srgb,var(--ink) 18%,transparent);border-radius:.6rem;padding:.5rem .7rem;background:var(--surface);color:var(--ink)}
main{width:min(100% - 2rem,72rem);margin:0 auto}.hero{padding:clamp(3.5rem,10vw,8rem) 0}.eyebrow,.sample-label{color:var(--accent);font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.hero h1{max-width:14ch;margin:.8rem 0;font-size:clamp(2.6rem,7vw,5.6rem);letter-spacing:-.065em;line-height:.98}.sample-copy{max-width:38rem;color:var(--muted);line-height:1.7}.section{scroll-margin-top:5rem;padding:clamp(2.5rem,6vw,4.5rem) 0;border-top:1px solid color-mix(in srgb,var(--ink) 12%,transparent)}.section h2{margin:.5rem 0 1.25rem;font-size:clamp(1.7rem,4vw,2.7rem);letter-spacing:-.04em}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:1rem}.card{border:1px solid color-mix(in srgb,var(--ink) 12%,transparent);border-radius:1rem;padding:1.2rem;background:var(--surface)}.card h3{margin:.55rem 0}.sample-label{display:block;font-size:.64rem;letter-spacing:.05em}.sample-price{color:var(--accent)}.gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.8rem}.gallery__tile{display:grid;min-height:clamp(8rem,22vw,17rem);align-content:center;justify-items:center;gap:.45rem;border:1px dashed color-mix(in srgb,var(--accent) 45%,transparent);border-radius:1rem;color:var(--muted);background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 12%,var(--surface)),var(--surface));font-weight:700}.gallery__tile small{font-size:.68rem;font-weight:400}.section--accent{margin:1rem 0 2rem;border:0;border-radius:1.2rem;padding:2rem;background:color-mix(in srgb,var(--accent) 10%,var(--surface))}.is-inspected{outline:3px solid var(--accent);outline-offset:-3px}.button{display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:999px;padding:.8rem 1.1rem;background:var(--accent);color:white;text-decoration:none;font-weight:700;cursor:pointer}.demo-form{display:grid;max-width:34rem;gap:1rem}.demo-form label{display:grid;gap:.4rem;font-size:.85rem;font-weight:650}.demo-form input,.demo-form textarea{width:100%;border:1px solid color-mix(in srgb,var(--ink) 18%,transparent);border-radius:.6rem;padding:.7rem;background:var(--surface);color:var(--ink)}.form-status{min-height:1.3rem;color:var(--accent);font-size:.82rem}footer{padding:2rem 1rem;text-align:center;color:var(--muted);font-size:.76rem}
@media(max-width:600px){.site-header{padding:.8rem 1rem}.nav-toggle{display:inline-flex}.navigation{position:absolute;top:100%;right:0;left:0;display:none;align-items:stretch;flex-direction:column;gap:0;padding:.4rem 1rem 1rem;background:var(--surface);border-bottom:1px solid color-mix(in srgb,var(--ink) 12%,transparent)}.navigation[data-open="true"]{display:flex}.navigation a{padding:.8rem}.gallery{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;
}

export function createPrototypeHtml(
  components: readonly MappedPrototypeComponent[],
  template: PrototypeTemplate,
): string {
  if (!components.length) {
    throw new Error("At least one confirmed requirement must map to a component.");
  }

  const nav = components
    .map(
      ({ definition }) =>
        `<a href="#${escapeHtml(definition.id)}">${escapeHtml(definition.label)}</a>`,
    )
    .join("");
  const sections = components
    .map(({ definition, requirementIds, requirements }) => {
      const evidenceIds = requirements.flatMap((requirement) =>
        requirement.evidence.map((evidence) => evidence.id),
      );
      return definition.renderHtml(requirementIds, evidenceIds);
    })
    .join("\n");
  const showMenuToggle = components.length > 2;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="A local prototype generated from confirmed requirements.">
<title>${escapeHtml(template.label.replace(" sample palette", ""))} · Prototype</title>
<style>${styles(template)}</style>
</head>
<body>
<header class="site-header" id="top">
<a class="brand" href="#top">${escapeHtml(template.label.replace(" sample palette", ""))} preview</a>
${showMenuToggle ? '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="prototype-navigation">Menu</button>' : ""}
<nav class="navigation" id="prototype-navigation" aria-label="Prototype navigation">${nav}</nav>
</header>
<main>${sections}</main>
<footer>Prototype preview · Sample presentation choices, content, and interactions. Confirm before production use.</footer>
<script>
const toggle=document.querySelector(".nav-toggle");
const navigation=document.querySelector(".navigation");
if(toggle&&navigation){toggle.addEventListener("click",()=>{const open=toggle.getAttribute("aria-expanded")!=="true";toggle.setAttribute("aria-expanded",String(open));navigation.dataset.open=String(open)});navigation.addEventListener("click",event=>{if(event.target instanceof HTMLAnchorElement){toggle.setAttribute("aria-expanded","false");navigation.dataset.open="false"}})}
document.querySelectorAll(".demo-form").forEach(form=>form.addEventListener("submit",event=>{event.preventDefault();const status=form.querySelector(".form-status");if(status)status.textContent="Demo only: no message was sent or stored."}))
window.addEventListener("message",event=>{if(event.source!==window.parent||event.data?.type!=="briefready:inspect"||typeof event.data.componentId!=="string")return;document.querySelectorAll(".is-inspected").forEach(section=>section.classList.remove("is-inspected"));const section=document.getElementById(event.data.componentId);if(section&&section.matches("[data-requirements]")){section.classList.add("is-inspected");section.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"})}})
</script>
</body>
</html>`;
}
