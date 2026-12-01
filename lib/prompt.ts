// The agent prompt for an exhibit: what to build, from which recipe, with the stage's current settings.
import type { KnobSpec, LoopParams } from "./motion/stage-core";

export type PromptExhibit = {
  name: string;
  slug: string;
  desc: string;
  builders: string;
  src: string;
  gl?: boolean;
  recipe: string;
};

type PromptInput = {
  exhibit: PromptExhibit;
  label: string;
  /** Only the tab's knobs, with their labels and units. */
  knobs: { key: "duration" | "stagger" | "hold"; spec: KnobSpec }[];
  hasEase: boolean;
  params: LoopParams;
  /** Set for a stage that waits for the visitor instead of looping. */
  hint?: string;
  tabs: number;
  first: boolean;
  origin: string;
};

const CURVES: Record<string, string> = {
  signature: `CustomEase.create("signature", "M0,0 C0.2,1.5 0.35,1 1,1"); // fast start, overshoots about 8%, settles`,
  "signature-exit": `CustomEase.create("signature-exit", "M0,0 C0.55,0 0.85,0.3 1,1"); // slow start, fast finish, no overshoot`,
};

const ROLES: Record<string, string> = {
  duration: "each item's entrance",
  stagger: "between items",
  hold: "rest before it leaves or plays again",
};

const value = (n: number, unit: string) => (unit === "s" ? `${n.toFixed(2)} s` : `${Math.round(n)}${unit ? ` ${unit}` : ""}`);

export function buildPrompt(p: PromptInput): string {
  const { exhibit: e, params } = p;
  const skill = e.gl ? "animaxxing-webgl" : "animaxxing";
  const recipeFile = e.src === "motion-vocabulary" ? "references/motion-vocabulary.md" : `references/recipes/${e.src}.md`;
  const url = `${p.origin}/exhibits/${e.slug}${p.first ? "" : `#${params.variation}`}`;
  const title = p.tabs > 1 ? `the ${e.name} animation, ${p.label} variation` : `the ${e.name} animation`;

  const settings = p.knobs.map(({ key, spec }) => `- ${spec.label}: ${value(params[key], spec.unit)} (${ROLES[key]})`);
  if (p.hasEase) settings.push(`- Entrance ease: ${params.ease}`);
  const loops = !p.hint;
  if (loops) settings.push(`- Exit, if it leaves: quick and straight, about half the entrance, eased with signature-exit`);

  const curves = Object.entries(CURVES).filter(([name]) => (name === "signature-exit" ? loops : p.hasEase && params.ease === name));

  const lines = [
    `Add ${title} to my site. It is exhibit "${e.name}" in the Museum of Motion: ${url}`,
    "",
    `What it does: ${e.desc}`,
    "",
    "## Skill and recipe",
    `Use the ${skill} skill with GSAP. If it is not installed, install it first:`,
    "npx skills add https://github.com/johnpolacek/animaxxing-skills",
    "npx skills add https://github.com/greensock/gsap-skills",
    "",
    `Read ${skill}/${recipeFile} before writing code: ${e.recipe}`,
    `Builders: ${e.builders}`,
    ...(p.tabs > 1 ? [`Variation: ${p.label}`] : []),
    ...(p.hint ? [`Interaction: ${p.hint}`] : []),
    "",
    "## Settings",
    ...(settings.length ? ["Match these exactly:", ...settings] : ["Use the recipe's defaults."]),
    ...(curves.length
      ? ["", "Register these curves once with CustomEase, before any animation runs:", ...curves.map(([, code]) => code)]
      : []),
    "",
    "## Rules",
    "- Fit it to my existing markup and styles. Do not restyle anything.",
    "- Animate only transforms, opacity, clip-path, and font axes. Never layout or color.",
    "- Reduced motion: show the resting state at once, with no splitting and no loops.",
    "- Hover effects get a matching keyboard focus state, and never stick on touch.",
    "- Any loop longer than five seconds gets a pause control.",
    "- Clean up on unmount: revert splits, kill tweens and ScrollTriggers, remove listeners.",
    "",
    "Where to use it: [describe the element or page]",
  ];
  return lines.join("\n");
}
