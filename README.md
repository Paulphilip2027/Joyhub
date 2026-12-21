# JoyHub

JoyHub is a digital entertainment marketplace for movies, music, e-books, documentaries and short videos.

## Current stage
The repository contains the first mobile-first visual frontend prototype in `index.html`. It includes the green/purple visual direction, dark-mode toggle, content discovery feed, category filters and primary navigation.

The Appwrite project is active and now has five JoyHub-specific tables:
- `joyhub_profiles` — viewer and creator profile metadata
- `joyhub_channels` — creator channels and approval status
- `joyhub_media` — movies, music, books, documentaries and creator media
- `joyhub_library` — saved and unlocked media references
- `joyhub_follows` — free channel follows

Appwrite currently allows one database in this project on the selected plan. To keep JoyHub data separate without changing GistME data, these tables use the `joyhub_` prefix inside the existing `gistme_core` database. All five tables have row security enabled. Public catalog reads and user-specific row permissions still need to be configured in the application before real users can use them.

The sample listings are demonstration content only. Authentication, live Appwrite reads/writes, creator publishing, media playback, payments and production access control are not connected yet.

## Planned architecture
- GitHub: source code and version history
- Appwrite: authentication, database, storage and server functions
- Cloudflare: website hosting and delivery

## Appwrite configuration
See `appwrite.config.json` for the public endpoint, project ID, database ID and JoyHub table IDs. It contains no API key or private secret.

## Preview locally
Open `index.html` in a browser, or deploy the repository as a Cloudflare Pages static site.
