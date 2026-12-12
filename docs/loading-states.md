# Loading states

How page content loads, waits and reveals. Read before adding or changing a loading, pending or error state. Moved verbatim from CLAUDE.md (the nesting under one bullet was flattened).

- Gate page content on `isPending` and render a skeleton built from the
  kit's `Skeleton`, wrapped in `PendingState` (`@/components/shared/PendingState`,
  `label` required). Never a bare centered spinner, pulsing block or
  "Loading…" text for page content.
- A skeleton mirrors the real layout: same containers, paddings, gaps and
  each element's exact height, width and radius, so nothing moves when data
  lands. Put the skeleton where the content goes, not a stand-in page.
- `PendingState` stays invisible for 180ms then fades in, so a fast answer
  shows nothing and then the content. Never add a timer for this.
- The content that replaces a skeleton gets `animate-reveal` on its root
  (soft rise; a plain fade under reduced motion). Transform and opacity
  only: never animate height or layout.
- `PendingState` is a `role="status"` region whose sr-only label labels
  the region for assistive technology; it mounts together with its text,
  so it is not reliably announced. Never put `aria-busy` on it. The
  `Skeleton` blocks are `aria-hidden`.
- Reduced motion: the skeleton sheen and spinner rotation stop, reveal is a
  plain fade. Every new loading animation honours
  `prefers-reduced-motion`.
- `Spinner` is only for buttons and inline actions (an input's submit, a
  row action), never page content. Buttons show it through
  `isLoading`, which keeps the button's width; never prepend a spinner to
  a label.
- Signed-out visitors never see a session-check loader: while
  `useSession` is pending, render the signed-out UI (or nothing in that
  slot, at its final size). The one exception is `readSessionHint()`, a
  boolean the session query keeps in `localStorage`: while pending,
  `AuthLayout` sends a browser that was last signed in straight to
  `/vault`, whose unlock screen is the waiting state.
- `isError` renders the error with a retry (`QueryErrorState`).
