// Search snippets for /phases/1, /phases/2 and /phases/3 only.
// Each title is the full <title>, including " | Uppercut Labs".
// The phase frontmatter title and summary stay as they are for the visible pages.
export const phasesSeo: Record<string, { title: string; description: string }> =
  {
    "/phases/1": {
      title:
        "Build your first app with an AI agent, even on a phone | Uppercut Labs",
      description:
        "Set up your AI agent and accounts, then build and test your first small working app. Start on your phone, with no programming language to learn first.",
    },
    "/phases/2": {
      title:
        "Plan, build and deploy your own app with an AI agent | Uppercut Labs",
      description:
        "Set up your computer, save your progress to a private repository, and plan, build and deploy a project with your AI agent that you can return to later.",
    },
    "/phases/3": {
      title: "Make your software usable by AI agents | Uppercut Labs",
      description:
        "Make your software discoverable, operable or connected for AI agents, prove it with a real client, and release it so another person can install it.",
    },
  };
