# Public image delivery
- Share hero delivery decisions between the runtime image and production preload; resolve actual emitted candidates so hashes, sizes and configured overrides never drift.
- Keep homepage image and staff chunk hints conditional on the actual URL, because the homepage document also serves private SPA fallbacks; retain the staff precache manifest.