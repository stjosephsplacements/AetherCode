# Cinematic images

Artwork shown on the public pages and the sign-in pages. Each file is a slot
in `index.ts`; the components in `components/site/artwork.tsx` place them.
Imported images are served from `/_next/static`, so signed-out visitors can
load them.

| File | Where | Words sit |
|---|---|---|
| `hero.webp` | Landing page, behind the headline | centre |
| `why.webp` | Landing page, why AetherCode | below |
| `story.webp` | Landing page, how an exam runs | left |
| `stage.webp` | Landing page, behind the four exam screens | below |
| `fairness.webp` | Landing page, fairness panel | below |
| `roles.webp` | Landing page, roles | left |
| `features.webp` | Landing page, features | right |
| `practice.webp` | Landing page, between exams | left |
| `engine.webp` | Landing page, execution engine | right |
| `security.webp` | Landing page security section, security page | left |
| `exam-day.webp` | Landing page, exam morning | below |
| `faq.webp` | Landing page, questions | left |
| `closing.webp` | Landing page, closing panel | below |
| `about.webp` | About page | left |
| `architecture.webp` | Architecture page | right |
| `changelog.webp` | Changelog page | right |
| `help.webp` | Help center | left |
| `privacy.webp` | Privacy page | left |
| `status.webp` | Status page | left |
| `system-check.webp` | Laptop check page | left |
| `terms.webp` | Terms page | left |
| `not-found.webp` | Page not found | below |
| `sign-in.webp` | Sign-in and password pages, left panel | below |

`sign-in.webp` is not 16:9: it is cut to the door (about 4:5).
Pictures are served as saved, without re-encoding.

To replace one, keep the name and the shape: 16:9, at least 1672 px wide, pure
black where the words sit, WebP, under about 200 KB. The current files were
saved at quality 80 with the black point lifted slightly so that backgrounds
are true black.

Only add images you are allowed to use on a published site. The prompts used
to generate this set are in `PROMPTS.md`.
