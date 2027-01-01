// Keep the original project registry intact. Subsequent batches only add public sites.
import {
  webProjects as baseSites,
  galleryProjects as baseGallery,
  projectAudit as previousReview
} from "./web-projects.mjs";
import { januaryProjects, januaryReview } from "./january-projects.mjs";

// Case numbers use publication order, while the gallery leads with recent additions.
export const webProjects = [...baseSites, ...januaryProjects];
export const galleryProjects = [...januaryProjects, ...baseGallery];
if (new Set(webProjects.map(item => item.liveUrl)).size !== webProjects.length) {
  throw new Error("Duplicate website in the portfolio");
}

export const projectAudit = {
  ...previousReview,
  githubRepositories: 119,
  vercelProjects: 136,
  listedProjects: webProjects.length,
  sourceAuditedAt: januaryReview,
  registryUpdatedAt: januaryReview
};
