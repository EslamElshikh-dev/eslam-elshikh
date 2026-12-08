import { profileBrand } from './profile-brands.mjs';

const BUSINESS_INFO = 'https://mybusinessbusinessinformation.googleapis.com/v1';
const VERIFICATIONS = 'https://mybusinessverifications.googleapis.com/v1';
const MEDIA = 'https://mybusiness.googleapis.com/v4';

const categoryId = (name) =>
  typeof name === 'string' && /^(?:categories\/)?gcid:[a-z0-9_-]{1,100}$/.test(name)
    ? name.replace(/^categories\//, '')
    : null;

function locationCard(location, labels) {
  const category = location.categories?.primaryCategory;
  const id = categoryId(category?.name);
  const label = labels.get(id) || category?.displayName || null;
  const open = location.openInfo?.status;
  return {
    name: location.name,
    title: location.title,
    phone: location.phoneNumbers?.primaryPhone ?? null,
    locality: location.storefrontAddress?.locality ?? null,
    businessType: location.serviceArea?.businessType ?? null,
    businessRegion: location.serviceArea?.regionCode ?? null,
    category: label ? { id: id || label, label } : null,
    openStatus: ['OPEN', 'CLOSED_TEMPORARILY', 'CLOSED_PERMANENTLY'].includes(open) ? open : null,
  };
}

export async function directoryCards(get, locations) {
  const labels = new Map();
  const ids = new Set();
  for (const location of locations) {
    const category = location.categories?.primaryCategory;
    const id = categoryId(category?.name);
    if (id && !/\p{Script=Arabic}/u.test(category.displayName || '')) ids.add(id);
  }
  if (ids.size) {
    const endpoint = new URL(`${BUSINESS_INFO}/categories:batchGet`);
    endpoint.searchParams.set('languageCode', 'ar');
    endpoint.searchParams.set('regionCode', 'SA');
    endpoint.searchParams.set('view', 'BASIC');
    for (const id of ids) endpoint.searchParams.append('names', id);
    try {
      const data = await get(endpoint.href);
      for (const category of data.categories ?? []) {
        const id = categoryId(category.name);
        if (ids.has(id) && category.displayName) labels.set(id, category.displayName);
      }
    } catch (error) {
      if (error.providerStatus === 401) throw error;
    }
  }
  return locations.map((location) => locationCard(location, labels));
}

function merchantStatus(voice) {
  const reason = voice.complyWithGuidelines?.recommendationReason;
  if (reason === 'BUSINESS_LOCATION_SUSPENDED') return 'suspended';
  if (reason === 'BUSINESS_LOCATION_DISABLED') return 'disabled';
  if (voice.resolveOwnershipConflict) return 'ownership_conflict';
  if (voice.complyWithGuidelines) return 'guideline_review';
  if (voice.verify) return voice.verify.hasPendingVerification ? 'verification_started' : 'verify';
  if (voice.waitForVoiceOfMerchant) return 'review';
  if (voice.hasVoiceOfMerchant === true) return 'active';
  return 'unknown';
}

function googlePhotoUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username || url.password || url.port ||
      !/^[a-z0-9-]+\.(?:googleusercontent|ggpht)\.com$/.test(url.hostname)
    ) return null;
    return url.href;
  } catch {
    return null;
  }
}

function profilePhotoUrl(media, fixedResource = false) {
  if (!media) return null;
  const category = media.locationAssociation?.category;
  const photo = media.mediaFormat === 'PHOTO' || (fixedResource && !media.mediaFormat);
  const logo = ['PROFILE', 'LOGO'].includes(category) || (fixedResource && !category);
  if (!photo || !logo) return null;
  return [media.thumbnailUrl, media.googleUrl, media.sourceUrl].map(googlePhotoUrl).find(Boolean) ?? null;
}

async function listedProfilePhoto(get, resource) {
  const url = new URL(resource);
  url.searchParams.set('pageSize', '100');
  for (let page = 0; page < 2; page++) {
    const data = await get(url.href);
    for (const item of data.mediaItems ?? []) {
      const logoUrl = profilePhotoUrl(item);
      if (logoUrl) return logoUrl;
    }
    if (!data.nextPageToken) break;
    url.searchParams.set('pageToken', data.nextPageToken);
  }
  return null;
}

async function photoDetails(get, account, location, logos) {
  if (!logos) return { logoUrl: null, logoState: 'unavailable', mediaBlocked: false };
  const resource = `${MEDIA}/${account}/${location}/media`;
  try {
    const media = await get(`${resource}/profile`).catch((error) => {
      if (error.providerStatus === 404) return null;
      throw error;
    });
    const logoUrl = (media && profilePhotoUrl(media, true)) || await listedProfilePhoto(get, resource);
    return { logoUrl, logoState: logoUrl ? 'found' : 'missing', mediaBlocked: false };
  } catch (error) {
    if (error.providerStatus === 401) throw error;
    return {
      logoUrl: null,
      logoState: error.providerStatus === 404 ? 'missing' : 'unavailable',
      mediaBlocked: ['SERVICE_DISABLED', 'ACCESS_NOT_CONFIGURED'].includes(error.reason),
    };
  }
}

export async function directoryCardDetails(get, account, locations, logos) {
  const cards = await Promise.all(locations.map(async (name) => {
    const [state, photo] = await Promise.all([
      get(`${VERIFICATIONS}/${name}/VoiceOfMerchantState`).then(merchantStatus).catch((error) => {
        if (error.providerStatus === 401) throw error;
        return 'unavailable';
      }),
      photoDetails(get, account, name, logos),
    ]);
    const { websiteLogoUrl, mark } = profileBrand(name);
    return {
      name,
      status: state,
      ...photo,
      logoUrl: photo.logoUrl ?? websiteLogoUrl,
      logoSource: photo.logoUrl ? 'google' : websiteLogoUrl ? 'website' : 'marsad',
      ...(photo.logoUrl && websiteLogoUrl ? { fallbackLogoUrl: websiteLogoUrl } : {}),
      ...(mark ? { mark } : {}),
    };
  }));
  return { cards, mediaBlocked: logos && cards.some((card) => card.mediaBlocked) };
}
