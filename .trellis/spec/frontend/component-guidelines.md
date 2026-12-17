# Component Guidelines

There are three component kinds. Pick one before writing the file.

| Kind | Location | Rendered by | Styling attribute |
|------|----------|-------------|-------------------|
| Astro component | `src/components/`, `src/layouts/`, `src/pages/` | server, at build time | `class` |
| React island | `src/react/components/`, project `_index.tsx` | browser only | `className` |
| shadcn primitive | `src/react/ui/` | imported by islands | `className`, `cn()`, `cva` |

## Astro components

Props are a frontmatter `type Props`. Destructure `Astro.props`. Children go through `<slot />`.

`src/layouts/PageLayout.astro`:

```astro
type Props = {
  title: string;
  description: string;
};

const { description, title } = Astro.props;
```

Site pages pass `title` and `description` from `src/consts.ts` (`HOME`, `BLOG`, `USES`, and so on) into `PageLayout`. `Head.astro` turns that into `` `${title} | ${SITE.NAME}` ``.

Use `class`, not `className`, on HTML elements in `.astro` files. React children embedded in Astro still use `className`, because they are React. `src/components/NavLinks.astro` uses `class` on links and `className` on Lucide icons.

## React islands

Use `client:only="react"` for interactive demos that need React immediately, such as `src/pages/projects/blurry/index.astro`. Keep browser APIs inside client logic. Reading pages use Astro components and native controls. Mount React dynamically for the search dialog, comments and mobile reading progress.

Each `client:only` directive is its own React root. A hook or context in one island is invisible to another. Shared browser state goes through the stores in [State Management](./state-management.md), not through a provider wrapped around `PageLayout`.

`Minimal.astro` is the exception: `<I18nProvider client:only="react">` wraps `<slot />`, so demo pages inside that slot can call `useTranslation`. `PageLayout` does not do this. Do not add `useTranslation` to header islands and expect it to work.

Feature components are function components. ESLint rule `react/no-class-component` is an error. Default export is the common shape (`export default Comment` in `src/react/components/Comment.tsx`). Named exports are also used (`I18nProvider`, `HelpDrawer`). Folder islands re-export from `index.ts`.

Props for a small island can be `React.FC` with no props (`ColorMode`). When there are props, use a named interface next to the component (`I18nProviderProps` in `src/react/components/I18nProvider.tsx`). Do not use PropTypes (`react/no-prop-types` is an error).

Form-heavy demos keep the schema next to the component and the pure updates in `_logic.ts`. `src/pages/projects/blurry/_index.tsx` defines a Zod `formSchema`, uses `react-hook-form`, and imports `getBackgroundValueUpdate` from `./_logic`.

## shadcn primitives

`src/react/ui/button.tsx` is the pattern: `cva` variants, `React.forwardRef`, `asChild` via Radix `Slot`, and `cn()` from `@lib/utils`. These files use double quotes and are ignored by ESLint (`eslint.config.mjs` ignores `src/react/ui/**/*`) and by `tsconfig.json` (`exclude: ["src/react/ui/"]`).

When a feature needs a button, import `{ Button, buttonVariants }` from `@react/ui/button`. Do not copy the primitive into `src/react/components/`. Do not reformat `src/react/ui/` to single quotes as a drive-by change.

DaisyUI is used as class names on feature markup, prefixed `daisy-` (`daisy-swap`, `daisy-theme-controller` in `ColorMode.astro`). Do not import DaisyUI React components. There are none in this repo.

## Styling

- Feature TypeScript uses the `@antfu/eslint-config` style: semicolons, single quotes, 2-space indent, max line length 120 (`eslint.config.mjs`).
- Merge Tailwind classes with `cn()` from `src/lib/utils.ts` (`clsx` + `tailwind-merge`). Do not concatenate class strings when both sides may set the same utility.
- Static icons in Astro templates render at build time without client directives.
- Global visual tokens and article styles belong in `src/styles/`, not in a one-off `<style>` block, unless the rule is local to one Astro component the way `.logo-container` is local to `Header.astro`.

## Anti-patterns

- Do not server-render a React island. If it touches `document` or `localStorage` at render time, `client:load` will break the build. Follow the existing `client:only="react"` usage.
- Do not define a component inside another component (`react/no-nested-component-definitions`).
- Do not pass `children` as a prop (`react/no-children-prop`).
- Do not use `class` on a React component or `className` on a plain HTML tag in an `.astro` file.

## Reading page startup

### Scope
Keep the header, text annotations, dates and list cards usable without downloading React.

### Signatures
`connectSearch(host: HTMLElement)` returns a cleanup function. `mountSearch(appId, appKey, hide)` returns `render(show)` and `unmount()`.

### Contracts
`SearchButton.astro` passes only the public Algolia app ID and search key as data attributes. `ReadingExtras.astro` observes the comments container with a 600px margin. The progress effect starts on scrolling at widths below 40rem when reduced motion is off.

### Validation and errors
Missing search credentials or a failed import show a retry button. Escape or removal of the host cancels pending UI. Disconnect listeners and unmount roots on Astro navigation.

### Cases
A long article initially fetches no React runtime. A short article may immediately load comments if its footer is near the viewport. An import completing after navigation must not reopen the old panel.

### Tests
Run `pnpm test` and `node --test tests/responsive-layout.test.mjs`. Verify the native navigation with scripts disabled and inspect the initial production requests before scrolling or opening search.

### Import boundary
A static import of the search panel or React DOM from the header would load the runtime on every page. Keep the dynamic import inside the search action and mount into a dedicated container outside the sticky header.
