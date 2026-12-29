# Animated GitHub profile cards

## Edit later
Edit only `profile/config.json` for your bio, stack, projects, links, location, and photo path. Replace `avatar.webp` if you want to change the portrait.

Add your Instagram profile URL to `links.instagram` before publishing. It is intentionally blank because no profile URL was supplied.

## Build

```bash
npm install
npm run fetch
npm run render
```

`fetch.mjs` reads public profile data through GitHub GraphQL when `GITHUB_TOKEN` is set. Without a token it exits successfully; the renderer marks cards using fallback values as **Sample data**.

## Local preview

```bash
npm run preview
```

Open http://localhost:4173/preview/index.html.

The GitHub Actions workflow runs daily, manually, and when `profile/` changes (excluding generated `profile/cards/`). It commits only generated README/card changes. It does not push from this local build.
