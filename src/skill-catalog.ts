// The site's one view of the skills catalog: content/skills/catalog.generated.json, which
// `npm run sync-skills` writes from a skills release, plus the hand-edited page-only fields
// in content/skills/overlay.json. Nothing else in this repository lists skills.
import catalogFile from "../content/skills/catalog.generated.json" with { type: "json" };
import overlayFile from "../content/skills/overlay.json" with { type: "json" };
import type { ProductInfo, SkillEntry, SkillPrerequisite } from "./site-data";

type GeneratedSkill = {
  readonly kind: "skill";
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly category: string;
  readonly order: number;
  readonly version: string;
  readonly source?: string;
  readonly relatedSkills: readonly string[];
  readonly prerequisites: readonly SkillPrerequisite[];
  readonly hosted?: { readonly current: string; readonly versioned: string };
  readonly hostedVersions: readonly string[];
};

type GeneratedPointer = ProductInfo & {
  readonly kind: "pointer";
  readonly replaces: readonly string[];
};

type GeneratedRetired = {
  readonly kind: "retired";
  readonly id: string;
  readonly retiredIn: string;
  readonly pointer: string;
};

export type GeneratedCatalog = {
  readonly schemaVersion: 1;
  readonly package: string;
  readonly packageVersion: string;
  readonly categories: readonly string[];
  readonly skills: readonly GeneratedSkill[];
  readonly pointers: readonly GeneratedPointer[];
  readonly retired: readonly GeneratedRetired[];
  readonly install: {
    readonly package: string;
    readonly version: string;
    readonly command: string;
  };
};

type OverlayEntry = {
  readonly placement?: { readonly category: string; readonly order: number };
  readonly compatibility?: readonly SkillPrerequisite[];
};

/** Page-only fields. It may not add or remove a skill, a pointer entry or a retired id. */
export type SkillOverlay = {
  readonly schemaVersion: 1;
  readonly skills: Readonly<Record<string, OverlayEntry>>;
  readonly pointers: Readonly<Record<string, OverlayEntry>>;
};

export const generatedCatalog: GeneratedCatalog =
  catalogFile as unknown as GeneratedCatalog;
export const skillOverlay: SkillOverlay =
  overlayFile as unknown as SkillOverlay;

/** Throws when the overlay names something the catalog does not have, or a field the pages do not read. */
export function checkOverlay(
  catalog: GeneratedCatalog,
  overlay: SkillOverlay,
): void {
  const fields: ReadonlySet<string> = new Set(["placement", "compatibility"]);
  const groups: readonly (readonly [
    string,
    ReadonlySet<string>,
    Readonly<Record<string, OverlayEntry>>,
  ])[] = [
    [
      "skills",
      new Set(catalog.skills.map((skill) => skill.id)),
      overlay.skills,
    ],
    [
      "pointers",
      new Set(catalog.pointers.map((pointer) => pointer.id)),
      overlay.pointers,
    ],
  ];
  if (overlay.schemaVersion !== 1)
    throw new Error("content/skills/overlay.json: unknown schemaVersion");
  for (const [group, ids, entries] of groups) {
    for (const [id, entry] of Object.entries(entries)) {
      if (!ids.has(id))
        throw new Error(
          `content/skills/overlay.json: ${group}.${id} is not in the catalog; the overlay cannot add an entry`,
        );
      for (const field of Object.keys(entry))
        if (!fields.has(field))
          throw new Error(
            `content/skills/overlay.json: ${group}.${id}.${field} is not a page-only field`,
          );
    }
  }
}

function dvnSlug(selector: string | null): string[] {
  return selector === null ? [] : [selector.replace(/^public\//, "")];
}

/**
 * Every page the catalog produces. A retired id that is still listed among the
 * catalog skills (a release candidate) is shown as retired, not as a skill.
 */
export function buildSkillEntries(
  catalog: GeneratedCatalog,
  overlay: SkillOverlay,
): readonly SkillEntry[] {
  checkOverlay(catalog, overlay);
  const retiredIds: ReadonlySet<string> = new Set(
    catalog.retired.map((item) => item.id),
  );
  const skills: SkillEntry[] = catalog.skills
    .filter((skill) => !retiredIds.has(skill.id))
    .map((skill) => ({
      kind: "skill",
      id: skill.id,
      slug: skill.id,
      title: skill.title,
      summary: skill.summary,
      category: skill.category,
      order: skill.order,
      version: skill.version,
      source: skill.source ?? "devin-thomas/skills",
      relatedSkills: skill.relatedSkills,
      prerequisites:
        overlay.skills[skill.id]?.compatibility ?? skill.prerequisites,
      hosted: skill.hosted ?? null,
      product: null,
      retiredIn: null,
      dvnSlugs: [skill.id],
    }));
  const pointers: SkillEntry[] = catalog.pointers.map((pointer) => {
    const placement = overlay.pointers[pointer.id]?.placement;
    return {
      kind: "pointer",
      id: pointer.id,
      slug: pointer.id,
      title: pointer.title,
      summary: pointer.summary,
      category: placement?.category ?? "",
      order: placement?.order ?? 0,
      version: null,
      source: null,
      relatedSkills: [],
      prerequisites: overlay.pointers[pointer.id]?.compatibility ?? [],
      hosted: null,
      product: pointer,
      retiredIn: null,
      dvnSlugs: pointer.skills.flatMap((skill) => dvnSlug(skill.dvnSelector)),
    };
  });
  const retired: SkillEntry[] = catalog.retired.map((item) => {
    const pointer = catalog.pointers.find((entry) => entry.id === item.pointer);
    if (pointer === undefined)
      throw new Error(
        `Retired skill ${item.id} names an unknown pointer ${item.pointer}`,
      );
    const own = pointer.skills.find((skill) => skill.id === item.id);
    return {
      kind: "retired",
      id: item.id,
      slug: item.id,
      title:
        item.id === pointer.id
          ? pointer.title
          : `${pointer.title} (${item.id})`,
      summary: pointer.summary,
      category: "",
      order: 0,
      version: null,
      source: null,
      relatedSkills: [],
      prerequisites: overlay.pointers[pointer.id]?.compatibility ?? [],
      hosted: null,
      product: pointer,
      retiredIn: item.retiredIn,
      dvnSlugs: dvnSlug(own?.dvnSelector ?? null),
    };
  });
  const seen = new Set<string>();
  for (const entry of [...skills, ...pointers, ...retired]) {
    // One address, one page: a pointer and a retired id may share an id; the retired page then wins.
    const key = `${entry.kind}:${entry.id}`;
    if (seen.has(key)) throw new Error(`The catalog lists ${key} twice`);
    seen.add(key);
  }
  return [...skills, ...pointers, ...retired];
}

/** The entry a /skills/<slug> address shows: a retired id first, then a pointer entry, then a skill. */
export function pageEntry(
  entries: readonly SkillEntry[],
  slug: string,
): SkillEntry | undefined {
  for (const kind of ["retired", "pointer", "skill"] as const) {
    const found = entries.find(
      (entry: SkillEntry): boolean =>
        entry.kind === kind && entry.slug === slug,
    );
    if (found !== undefined) return found;
  }
  return undefined;
}

/** One entry per address, in the order skills, pointer entries, retired ids. */
export function pageEntries(
  entries: readonly SkillEntry[],
): readonly SkillEntry[] {
  return [
    ...new Set(entries.map((entry: SkillEntry): string => entry.slug)),
  ].map((slug: string): SkillEntry => pageEntry(entries, slug) as SkillEntry);
}

export const skillEntries: readonly SkillEntry[] = buildSkillEntries(
  generatedCatalog,
  skillOverlay,
);

/**
 * The order of skills.json, skills.md and list_skills: catalog skills by category and order,
 * then pointer entries, then retired ids (each group by id).
 */
export function listingOrder(
  entries: readonly SkillEntry[],
): readonly SkillEntry[] {
  const skills: SkillEntry[] = entries
    .filter((entry: SkillEntry): boolean => entry.kind === "skill")
    .sort((a: SkillEntry, b: SkillEntry): number =>
      byCatalogOrder(generatedCatalog.categories, a, b),
    );
  const named = (kind: "pointer" | "retired"): SkillEntry[] =>
    entries
      .filter((entry: SkillEntry): boolean => entry.kind === kind)
      .sort((a: SkillEntry, b: SkillEntry): number => a.id.localeCompare(b.id));
  return [...skills, ...named("pointer"), ...named("retired")];
}

/** Catalog order: category, then order within it. */
export function byCatalogOrder(
  categories: readonly string[],
  a: SkillEntry,
  b: SkillEntry,
): number {
  return (
    categories.indexOf(a.category) - categories.indexOf(b.category) ||
    a.order - b.order ||
    a.title.localeCompare(b.title)
  );
}
