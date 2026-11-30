# Features

One folder per product area. Code that only one feature uses lives inside it.

- `editor/`: the 2D double-page editor (Fabric.js, Zustand store, toolbars, autosave).
- `viewer3d/`: the 3D magazine (React Three Fiber + drei), used by the reader and the editor's side preview.
- `magazines/`: magazines, members, issues, spreads, publishing (page order, table of contents).
- `invites/`: invite-only sign-up: invite links, the request form, emails via Resend.
- `discussion/`: the comment thread of each issue (nested replies, reactions, unread counts).

Shared helpers (Supabase, R2, formats) go in `src/lib`.
