---
name: Homework photo workflow
description: Parent-facing goal behind direct capture of school lesson and book pages.
---

Parents should be able to photograph a lesson page or a page from a lesson book directly in the app rather than first saving a photo to their gallery.

**Why:** The user found that gallery-only upload added steps when testing and explicitly wants fewer steps for parents.

The user later said the photo-intake page is the most useful part based on their experience, and requested it as the app's starting point with a photo/upload prompt and Untangle CTA.

The user wants everything except the photo-upload and Untangle journey hidden for now, with a very minimal Apple- or Duolingo-inspired interface and one clear CTA. This is temporary hiding, not permission to delete the other features or stored progress.

**How to apply:** Prioritize the photo-to-guidance workflow over dashboards or browsing. Keep direct camera capture an obvious starting action; gallery upload remains an alternative, not a required intermediate step. Keep supporting learning features intact but hidden until the user asks to restore them. Typed homework may remain a discreet fallback within the photo page.

Treat browser-side photo compression as optional for already accepted formats and sizes.

**Why:** A previously usable photo was rejected at the local preparation step; a browser decode failure reproduced the exact error even when the original file was readable.

**How to apply:** Keep size/type checks and cancellation. If local image decoding or canvas encoding fails, try reading the original photo and only show a blocking error if that read fails. Never upload until the parent taps Untangle.
