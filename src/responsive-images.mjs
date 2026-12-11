// Smaller copies of the same approved screenshots; originals remain the fallback.
const screenshots = [
  ['/assets/case-results/tawod-current-20261010.webp', 1348],
  ['/assets/products/kermez-overview-20261007.webp', 1348],
  ['/assets/projects/alya-catalog-20261007.webp', 1348],
  ['/assets/projects/bowdy-labs.webp', 1200],
  ['/assets/case-results/sama-current-20261010.webp', 1348],
  ['/assets/products/sama-overview.webp', 1200]
];

export const responsiveImages = Object.fromEntries(screenshots.map(([source, width]) => {
  const name = source.split('/').at(-1).replace(/\.webp$/, '');
  return [source, [480, 800].map(size => ({
    src: `/assets/responsive/20261211/${name}-${size}.webp`, width: size
  })).concat({ src: source, width })];
}));

export const signatureImageSizes = '(max-width: 620px) calc(100vw - 76px), (max-width: 900px) min(100vw - 80px, 548px), (max-width: 1280px) 35vw, 380px';
export const workImageSizes = '(max-width: 700px) calc(100vw - 36px), (max-width: 1100px) 45vw, 380px';

export function responsiveImageAttributes(source, sizes) {
  const candidates = responsiveImages[source];
  if (!candidates) return '';
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  return ` srcset="${candidates.map(image => `${image.src} ${image.width}w`).join(', ')}" sizes="${escape(sizes)}"`;
}
