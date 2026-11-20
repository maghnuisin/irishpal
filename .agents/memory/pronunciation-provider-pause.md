---
name: Pronunciation provider pause
description: User's cost constraint and the distinction between dictionary recordings and phrase synthesis.
---

The user asked to pause ElevenLabs to stop incurring costs and prefers the pronunciation on Teanglann. They want to retain ElevenLabs as a backup for possible future full-phrase playback, not as automatic failover. Do not resume paid ElevenLabs requests without the user's approval.

**Why:** Teanglann is a pronunciation dictionary with recorded entries in three dialects, not a verified arbitrary-phrase speech provider. Its official widget frames a dictionary page but does not document reuse of audio files or standalone controls. Joining isolated clips would lose connected speech, stress and rhythm.

**How to apply:** Frame the official entry for a selected word on demand and retain a direct-link fallback; keep complete phrase translations in IrishPal and be explicit that full-phrase playback is paused. Do not scrape, copy or embed audio files directly without confirmed permission. Distinguish the live build from preview and a provider's per-use charges from its subscription renewal.
