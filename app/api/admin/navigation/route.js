import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { getSetting, setSetting, SETTING_DEFAULTS } from "@/lib/settings";

export const GET = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  return json({ navigation: await getSetting("navigation", site.id), defaults: SETTING_DEFAULTS.navigation });
});

export const PUT = handler(async (request) => {
  const { site } = await requireSite(request, "publisher");
  const { navigation } = await body(request);
  if (!navigation?.header || !navigation?.footer || !Array.isArray(navigation.header.items)) throw new HttpError(400, "The menu data is incomplete.");
  const bad = JSON.stringify(navigation).match(/javascript:/i);
  if (bad) throw new HttpError(400, "Links cannot use javascript: addresses.");
  await setSetting("navigation", navigation, site.id);
  return json({ ok: true });
});
