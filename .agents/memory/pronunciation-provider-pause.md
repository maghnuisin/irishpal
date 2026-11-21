---
name: Pronunciation provider pause
description: User's cost constraint and the distinction between dictionary recordings and phrase synthesis.
---

The user prefers Teanglann for individual words and approved bringing ElevenLabs back for complete phrases only, provided its use is capped to avoid running up costs. Never generate automatically or fall back to paid word/audio synthesis.

**Why:** Teanglann is a pronunciation dictionary with recorded entries in three dialects, not a verified arbitrary-phrase speech provider. Its official widget frames a dictionary page but does not document reuse of audio files or standalone controls. Joining isolated clips would lose connected speech, stress and rhythm.

**How to apply:** Frame the official entry for a selected word on demand and retain a direct-link fallback. Mark phrase audio as generated, keep phonetic cues and word recordings available even when the monthly allowance is exhausted, and reserve the shared allowance before any provider request. If the ledger is unavailable, do not generate. Do not scrape, copy or embed dictionary audio files directly without confirmed permission. Distinguish the live build from preview and an app-side generation limit from the provider’s billing and subscription settings.
