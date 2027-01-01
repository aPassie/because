# Because

**Your team keeps losing its train of thought.** Because remembers what your team decided, who decided it and why, so people can ask their own AI agent instead of interrupting someone.

![Because landing page](src/assets/card.jpg)

## The problem

People now make a lot of decisions alone with their AI agent. Everyone can see the change, but the reason stays in one person's head. So the team interrupts that person, waits, or guesses.

## How it will work

- When something is decided, the agent saves what changed, who decided it and why.
- Anyone can ask their own agent: "Who did this, and why?"
- After an interruption, ask "Where was I?" and pick up your work again.
- Teammates can share skills their agents have learned.
- Big changes get a Notion doc, which the author approves before it is shared.

It is planned as one MCP server and one rule for your agent. You can host it yourself, or we can host it for a small fee.

## Status

In development. The landing page is ready; the product is being built next. The people and answers on the page are examples.

Character models: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT).

## Working on the page

Built with [Astro](https://astro.build), TypeScript, [three.js](https://threejs.org) and [Bun](https://bun.sh).

```sh
bun install
bun run dev      # work on it locally
bun run check    # check the types
bun run build    # make the finished site in dist/
```

- `src/site.ts`: the product name and the example answers.
- `src/pages/index.astro`, `src/styles/main.css`: words and layout.
- `src/scripts/main.ts`: buttons, the train menu and the camera for each section.
- `src/scene/`: the 3D carriage and people. `people.worker.ts` downloads and unpacks the people in the background.
- `tools/stills.mjs`: retakes the still pictures and the share card. Run it after changing how the scene looks.
