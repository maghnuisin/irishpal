---
name: Homework response latency
description: Keep Untangle fast without losing language annotations or necessary teaching guidance.
---

For routine homework analysis, prefer low reasoning overhead and concise parent guidance over long explanations and repeated metadata. Preserve necessary maths working, honest uncertainty, and full source instructions.

The user's target is “3 seconds or less” after tapping Untangle for the **first useful guidance**, with the complete result allowed to finish afterward. They chose this explicitly rather than requiring the whole guide within three seconds.

**Why:** The user explicitly asked to drastically reduce the wait after Untangle. A same-input development check showed that reducing reasoning overhead and duplicated annotations materially reduced response time without changing the provider or removing guidance.

**How to apply:** Benchmark representative text and photographed worksheets before increasing reasoning or response verbosity. Inline Irish tags identify mixed-language examples; do not require the model to repeat every tagged example in a separate annotation list. Retain annotations for untagged source transcription. Report measured samples as samples, not production-wide latency guarantees.
