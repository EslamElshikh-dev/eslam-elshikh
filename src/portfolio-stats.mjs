import { selectedWorkSlugs } from "./professional-identity.mjs";

// The other totals already come from the credentials, Maps and website registries.
export function portfolioStats(site) {
  const [credentials, selected, maps, websites] = site.stats;
  return [
    credentials,
    { ...selected, value: String(selectedWorkSlugs.length) },
    { ...maps, label: "نموذجًا من أعمال خرائط Google" },
    websites
  ];
}
