import { createHash } from 'node:crypto';

// Use the profile resource name, so similarly named businesses never share a logo.
const websiteLogos = {
  '9fcb696fea7d1e134ba91e75ca000b73967be1aae16070dbf5721732b0e16cc4': 'contractor.png',
  '35c8b1dd0a81fa11631250ee3aaa41ebf2f67a4a77c68547f2fd197272919884': 'abu-talin.png',
  '09fc4ff457c8de70b41787cc10013acb7fe32dba2b4921f595c958dcb5f53e72': 'jojo.png',
  'f259b0ea72eb6ff1c1c4bf68b28d65871f445a885718e846a50ca99648e66d7b': 'medhat.png',
  'e111097fb65a75471b4ce90e15f7d45723b61370c6c308df50abce93c2f03031': 'alfaqih.png',
  '13fb19e70dfb45dda9c3f06b6abf9c63bbe88664cc1a1bf495d9fdc8dba9b3ea': 'take-me-night.jpg',
};

const marsadMarks = {
  'a9102a1bd94b5180ecee89b34626135f8955149fb27803bfb6065f7a0c4afefc': { label: 'ع ر', kind: 'electric', tone: 'amber' },
  '4bd4947947868372590e03e7b1fb84df70a01d10e112c952154f6bdd98738242': { label: 'دلائل', kind: 'wood', tone: 'teal' },
  '0fdf145a019bcc801ffbb291760783761a33a51fa933fb9140727fc50bff69cb': { label: 'عمير', kind: 'wood', tone: 'indigo' },
  '9c2aeaa439182b62971d43496c87c6dfc3bab191c1df7433fffaba6e167ea689': { label: 'سالم', kind: 'paint', tone: 'rose' },
  '2674b7652d608a0cf2181e2f574f8cb8f9a493e9bee9f00bfc3756a7a23b56d2': { label: 'علي', kind: 'water', tone: 'blue' },
  'de6efdd65d991948a3c941ffa6f967551a2701eb967c3cbee738cc255d46f53f': { label: 'عدي', kind: 'paint', tone: 'violet' },
  'd313509002c3bcd115255503c8dea85a6be3c3408776e3e10b3fb46616a14d8e': { label: 'الماهر', kind: 'electric', tone: 'indigo' },
  'c4ef77a6d6f5b121b46bb2215b0b4e3f105ab8e5376469ca37b1a45dbb009851': { label: 'شهاب', kind: 'paint', tone: 'amber' },
  '9451c9ed62639d190a2d4833c358ebb7cf82572404cd3879a70449d2d2f3f771': { label: 'هاني', kind: 'glass', tone: 'teal' },
};

export function profileBrand(name) {
  const key = createHash('sha256').update(`marsad-profile-brand:v1:${name}`).digest('hex');
  const image = websiteLogos[key];
  return {
    websiteLogoUrl: image ? `/assets/google-business/brands/${image}` : null,
    mark: marsadMarks[key] ?? null,
  };
}
