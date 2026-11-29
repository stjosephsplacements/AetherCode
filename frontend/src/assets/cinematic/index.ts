import about from "./about.webp";
import architecture from "./architecture.webp";
import changelog from "./changelog.webp";
import closing from "./closing.webp";
import engine from "./engine.webp";
import examDay from "./exam-day.webp";
import fairness from "./fairness.webp";
import faq from "./faq.webp";
import features from "./features.webp";
import help from "./help.webp";
import hero from "./hero.webp";
import notFound from "./not-found.webp";
import practice from "./practice.webp";
import privacy from "./privacy.webp";
import roles from "./roles.webp";
import security from "./security.webp";
import signIn from "./sign-in.webp";
import stage from "./stage.webp";
import status from "./status.webp";
import story from "./story.webp";
import systemCheck from "./system-check.webp";
import terms from "./terms.webp";
import why from "./why.webp";

/** The public pages' artwork, one slot per picture. See README.md. */
export const ARTWORK = {
  about, architecture, changelog, closing, engine, examDay, fairness, faq, features, help, hero, notFound, practice, privacy, roles, security, signIn, stage, status, story, systemCheck, terms, why,
};

export type ArtworkSlot = keyof typeof ARTWORK;
