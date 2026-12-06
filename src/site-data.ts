export type SkillPrerequisite = {
  readonly skillId?: string;
  readonly platform?: string;
  readonly application?: string;
  readonly reason?: string;
};

/** How a product that ships a skill is installed (SPEC: pointer entries). */
export type InstallKind =
  | "pypi"
  | "npm"
  | "app-download"
  | "plugin-marketplace"
  | "repository";

export type ProductInstall = {
  readonly kind: InstallKind;
  readonly text: string;
  readonly url: string;
};

export type ProductSkill = {
  readonly id: string;
  readonly repository: string;
  readonly path: string;
  readonly dvnSelector: string | null;
  readonly hostedUrl: string | null;
};

/** The product behind a pointer entry or a retired skill. */
export type ProductInfo = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly homepage: string;
  readonly skills: readonly ProductSkill[];
  readonly install: readonly ProductInstall[];
};

export type SkillKind = "skill" | "pointer" | "retired";

/** One page of /skills/<id>: a catalog skill, a pointer entry or a retired id. */
export type SkillEntry = {
  readonly kind: SkillKind;
  readonly id: string;
  /** The page's address segment; always the id. */
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  /** Empty for a pointer entry the overlay does not place in a category. */
  readonly category: string;
  readonly order: number;
  /** Catalog skills only. */
  readonly version: string | null;
  /** The repository the skill's files come from; catalog skills only. */
  readonly source: string | null;
  readonly relatedSkills: readonly string[];
  readonly prerequisites: readonly SkillPrerequisite[];
  /** The hosted file addresses of a catalog skill that has hosted files. */
  readonly hosted: {
    readonly current: string;
    readonly versioned: string;
  } | null;
  /** The product for a pointer entry, or for a retired id. */
  readonly product: ProductInfo | null;
  /** The release that dropped a retired id. */
  readonly retiredIn: string | null;
  /** The dvn slugs (dvn.pw/<slug>) that serve this page's skills. */
  readonly dvnSlugs: readonly string[];
};

export type SkillVideo = {
  readonly url: string;
  readonly title?: string;
};

export type SkillLesson = {
  readonly skillId: string;
  readonly updated: string;
  readonly html: string;
  readonly video?: SkillVideo;
};

export type PackageEntry = {
  readonly name: string;
  readonly title: string;
  readonly summary: string;
  readonly repository: string;
};

export type SitePages = {
  readonly guide: string;
  readonly about: string;
  readonly cloudflareIphone: string;
};

export type PhaseOutlineEntry = {
  readonly id: string;
  readonly labelHtml: string;
  readonly lesson: boolean;
};

export type PhaseEntry = {
  readonly updated: string;
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly status: string;
  readonly order: number;
  readonly html: string;
  readonly outline: readonly PhaseOutlineEntry[];
};

export type LessonEntry = {
  readonly id: string;
  readonly phase: string;
  readonly level: number;
  readonly label: string;
  readonly title: string;
  readonly summary: string;
  readonly route: string;
  readonly status: string;
  readonly updated: string;
  readonly html: string;
};

export type RecommendationReferral = {
  readonly url: string;
  readonly disclosure: string;
};

export type RecommendationEntry = {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly requirement: string;
  readonly status: string;
  readonly recommended_by: string;
  readonly checked_at: string;
  readonly reason: string;
  readonly url: string;
  readonly referral?: RecommendationReferral;
};

export type SkillRecommendation = {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly author: string;
  readonly url: string;
};

export type SkillRecommendationGroup = {
  readonly group: string;
  readonly description: string;
  readonly items: readonly SkillRecommendation[];
};

export type SiteSkills = {
  /** Every page the catalog produces: catalog skills, pointer entries and retired ids. */
  readonly manifest: readonly SkillEntry[];
  /** How many skills the starterpack plugin bundles. */
  readonly bundledCount: number;
  readonly lessons: Readonly<Record<string, SkillLesson>>;
  readonly recommendations: readonly SkillRecommendationGroup[];
};

export type StyleOutlineEntry = {
  readonly id: string;
  readonly labelHtml: string;
};

export type StyleGuideEntry = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly humanSummary: string;
  readonly status: string;
  readonly updated: string;
  readonly acceptedThrough: string;
  readonly version: string;
  readonly route: string;
  readonly introHtml: string;
  readonly html: string;
  readonly outline: readonly StyleOutlineEntry[];
};

export type SiteStyles = {
  readonly guides: readonly StyleGuideEntry[];
};

export type SiteData = {
  readonly pages: SitePages;
  readonly phases: readonly PhaseEntry[];
  readonly lessons: readonly LessonEntry[];
  readonly recommendations: readonly RecommendationEntry[];
  readonly packages: readonly PackageEntry[];
  readonly skills: SiteSkills;
  readonly styles: SiteStyles;
  readonly prompt: string;
  readonly phase2Prompt: string;
  readonly instructionPacket: string;
};
