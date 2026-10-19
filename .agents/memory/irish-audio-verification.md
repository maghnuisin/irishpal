---
name: Irish phonics audio verification
description: Why generated transcripts cannot establish that Irish phoneme audio is suitable for children.
---

Treat audio generation success and IPA-looking transcripts as transport checks, not evidence of phonetic correctness.

**Why:** During live Irish phonics checks, a speech provider returned transcripts containing the requested IPA while an independent audio analysis flagged added schwas after stop consonants and shortened long vowels. Stronger instructions improved some whole-word output but did not reliably resolve consonant or blend clips.

**How to apply:** Inspect actual acoustic output when changing providers or prompts. Automated screening can reject obvious artifacts but cannot substitute for an Irish phonics educator's review. Do not relax rejection criteria just to make every play button succeed, and do not present machine acceptance as verified pronunciation.

A model advertising Gaeilge support does not establish that an English-labelled stock voice can demonstrate short Irish words or isolated phonemes reliably, even with explicit language selection and IPA controls.

**Why:** Both IPA-controlled and natural-spelling Irish samples from a Gaeilge-capable speech model were flagged for different consonant or vowel errors. Changing text format alone did not establish suitability.

**How to apply:** Evaluate the specific model–voice pair acoustically, especially fada vowel length and broad/slender consonants. Do not label a stock voice as native Dublin/Leinster merely because the model accepts `ga`.