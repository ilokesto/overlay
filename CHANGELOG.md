# @ilokesto/overlay

## 2.1.0

### Minor Changes

- 74e7c65: Upgrade the backing store to @ilokesto/store v3 while preserving the overlay API and lifecycle behavior.

## 2.0.4

### Patch Changes

- 7c42d87: Handle rejected requests opened through the ID-only `useOverlay().open()` API without changing rejection delivery to `display()` or direct store consumers.
- 52b76b7: Allow overlays with an empty string ID to be removed and settled through store, hook, and adapter controls. Omitting the removal ID or passing `undefined` continues to select the most recently inserted item.
- 01c4c02: Give each newly opened overlay a separate renderer lifetime so removing and reopening the same ID in one React batch resets adapter state and notifies removal and opening. Duplicate pending IDs continue to reuse the original request and renderer.

## 2.0.3

### Patch Changes

- b3d5fc2: Document the overlay API, lifecycle, and owned option/result fields in published TypeScript declarations.

## 2.0.2

### Patch Changes

- 4921769: Require Node.js 24.22.1 or newer and use the security-patched 24.22.1 release for development and CI.

## 2.0.1

### Patch Changes

- 6b429a4: Separate overlay list rendering, adapter binding and lifecycle dispatch into
  focused internal modules while preserving public APIs, plugin precedence and
  two-phase removal behavior.
- a921e3f: Refactor overlay closing state updates through a shared local transition helper.
- Updated dependencies [e3b4d79]
  - @ilokesto/store@2.0.1

## 2.0.0

### Major Changes

- dc598b5: Rebuild the shared state foundation with synchronous FIFO commit-snapshot
  notifications, immediate subscription disposal, independent callback registrations,
  and aggregated delivery errors. These are intentional observable changes from
  recursive, fail-fast notification delivery.

  Expose structural ReadableStore and StoreApi contracts, createStore, and explicit
  set/update operations. State now exports framework-neutral construction and
  composition from its root, createReducer handles, and bind/bindReducer entrypoints
  for React, Vue, Solid, Svelte, and Angular. Existing convenience creators share the
  same foundation, and Svelte set now stores callable values without invoking them.
  Reducer results also preserve callable value identity, and handles retain the
  capability types of an explicitly supplied Store.

  Migrate Form, Overlay, and Toast to the new Store construction surface; Modal
  inherits Overlay's updated notification foundation. Preserve framework support,
  middleware ordering, reducer metadata, SSR snapshots, and package capabilities.
  Packed Form verification inherits the root pnpm version so its local Store
  tarball override is honored in isolated consumer projects.

  See the bilingual State advanced migration guide and Store notification semantics.
  Version application and publishing are intentionally left to a later Changesets run.

### Patch Changes

- bb26d48: Point package repository links to the ilokesto organization monorepo and update the fetcher homepage before retiring the legacy repositories.
- 1e02b6c: Introduce Changesets for automated versioning and changelog management
- fdf305c: Report missing overlay adapters once per mounted item in development while keeping production and item lifecycle behavior unchanged.
- 50f99c2: Tie `onUnmount` lifecycle hooks to overlay store removal so provider teardown does not end a still-pending item lifecycle.
- de8ebec: Prevent consumer item props from overriding runtime-controlled adapter props such as `close`, `remove`, and `isOpen`.
- Updated dependencies [bb26d48]
- Updated dependencies [dc598b5]
- Updated dependencies [c850635]
- Updated dependencies [f3be972]
  - @ilokesto/store@2.0.0
