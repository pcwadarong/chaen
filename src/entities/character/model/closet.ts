export const parts = {
  hair: [
    'H02',
    'H05',
    'H06',
    'H15',
    'H07', // 짧은 머리
    'H01',
    'H08',
    'H10',
    'H09', // 단발과 중단발
    'H16',
    'H19', // 긴 생머리
    'H04',
    'H17',
    'H14', // 긴 웨이브와 곱슬머리, 반묶음
    'H13',
    'H11',
    'H18',
    'H12',
    'H03', // 땋거나 올려 묶은 머리
  ],
  eyes: ['E01', 'E02', 'E03', 'E04', 'E05', 'E06', 'E07', 'E08', 'E09', 'E10', 'E11', 'E12'],
  brows: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08'],
  mouth: ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08'],
  // 제작 순서 대신 비슷한 모양끼리, 같은 종류 안에서는 색이나 길이 순으로 나열합니다.
  top: [
    '00',
    'C1', // 가디건
    'B3',
    'A2',
    'D2', // 니트
    'A3',
    'B2',
    'B4',
    'C2', // 블라우스, 셔츠와 멜빵
    'A1',
    'C4', // 조끼
    'A4',
    'D4',
    'D1', // 겉옷
    'D3',
    'B1',
    'C3', // 하의까지 이어지는 옷
  ],
  bottom: [
    '00',
    'A4',
    'D4',
    'A2',
    'C2', // 긴 바지
    'A1',
    'S03',
    'C4',
    'C1', // 무릎 아래로 모이는 바지
    'B4',
    'B2', // 반바지
    'B3',
    'A3',
    'D1', // 치마
  ],
  shoe: [
    '00',
    'D4',
    'C2',
    'A1', // 끈 부츠
    'D2',
    'D1',
    'D3', // 털부츠와 긴 부츠
    'A2',
    'A4',
    'C4', // 로퍼와 끈 구두
    'A3',
    'C3',
    'B2',
    'C1',
    'B1', // 스트랩 구두
    'B3',
    'B4', // 샌들
  ],
  head: ['none', 'P00', 'P01', 'P02', 'T04', 'T01', 'T02', 'T03', 'T05', 'T06'],
  glasses: ['none', 'G02', 'G03', 'G04', 'G05', 'G01'],
} as const;
export type Slot = keyof typeof parts;
export const hairColors = {
  natural: '#603b31',
  black: '#282433',
  mocha: '#89634e',
  honey: '#dfb66e',
  copper: '#ad5231',
  rose: '#ce8089',
  ash: '#726887',
  silver: '#c3c4cf',
} as const;
export const eyeColors = {
  natural: '#af6531',
  black: '#3d3541',
  hazel: '#b29a45',
  green: '#448d72',
  blue: '#498ace',
  gray: '#8093a2',
  violet: '#8e69b7',
  rose: '#bc637e',
} as const;
// 피치는 공용 얼굴 텍스처에서 명암이 없는 피부의 원본 색입니다.
export const skinColors = {
  ivory: '#ffeddf',
  peach: '#ffdac2',
  sand: '#e7b38b',
  brown: '#bf805c',
  deep: '#87503b',
} as const;
const choices = {
  ...parts,
  hairColor: Object.keys(hairColors) as (keyof typeof hairColors)[],
  eyeColor: Object.keys(eyeColors) as (keyof typeof eyeColors)[],
  skinColor: Object.keys(skinColors) as (keyof typeof skinColors)[],
};
export type Look = { [K in keyof typeof choices]: (typeof choices)[K][number] };
export const defaultLook: Look = {
  hair: 'H01',
  eyes: 'E06',
  brows: 'B01',
  mouth: 'M04',
  head: 'P00',
  glasses: 'none',
  top: '00',
  bottom: '00',
  shoe: '00',
  hairColor: 'natural',
  eyeColor: 'natural',
  skinColor: 'peach',
};
/** 원피스와 롱코트는 자락까지 한 벌로 렌더링합니다. 기존 하의 선택값은 그대로 둡니다. */
export const isOnePiece = (top: Look[Slot]) => top === 'B1' || top === 'C3' || top === 'D3';
export const wornBottom = ({ top, bottom }: Look) => (isOnePiece(top) ? top : bottom);

const eyes = [
  'A_Round',
  'B_Lift',
  'C_Soft',
  'D_Dreamy',
  'E_Doe',
  'F1_Fox',
  'F2_Sleek',
  'H_Crescent',
  'J_Rest',
  'J2_FoxRest',
  'J3_Straight',
  'K_Squeeze',
];
const brows = ['A_Round', 'B_Lift', 'C_Soft', 'Straight', 'Bold', 'Angled', 'Short', 'Fine'];
const mouths = ['smile', 'Quiet', 'Grin', 'Laugh', 'Cat', 'Oh', 'Pout', 'Frown'];

/** 내보내기와 착장 선택에 공통으로 쓰는 눈·눈썹·입의 모델 노드 이름입니다. */
export const faceNames = (look: Look) => [
  'Eyes_' + eyes[parts.eyes.indexOf(look.eyes)],
  'Brows_' + brows[parts.brows.indexOf(look.brows)],
  'Mouth_' + mouths[parts.mouth.indexOf(look.mouth)],
];

/** 공용 뼈대를 먼저 두고 실제로 입을 의상과 표정, 머리, 장식만 한 번씩 요청합니다. */
export const closetModels = (look: Look) => {
  const ids = ['base', look.top, wornBottom(look), look.shoe];
  if (faceNames(look).some(name => !initialFaceNames.has(name))) ids.push('expressions');
  ids.push(look.hair, look.head, look.glasses);
  return [...new Set(ids.filter(id => id !== 'none'))];
};

const revisedFabric = new Set(['A2', 'A4', 'B4', 'D2', 'T05', 'T06']);

/** 미리 받기와 실제 착용, 파츠 내보내기가 같은 모델 주소를 사용합니다. */
export const closetModel = (id: string) => {
  const kind =
    id === 'base' ? 'base' : id === 'expressions' || /^[HGPT]/.test(id) ? 'accessory' : 'outfit';
  let version = 'v3';
  if (id === 'base' || id === '00' || id === 'expressions') version = 'v7';
  else if (kind === 'outfit' || id === 'H01' || id === 'H04') version = 'v6';
  else if (revisedFabric.has(id)) version = 'v5';
  else if (id.startsWith('H')) version = 'v4';
  return {
    kind,
    url: '/models/closet/' + version + '/' + id + '.glb',
  } as const;
};

/** 같은 옷 파일의 하의와 신발은 기존 이미지를 재사용하고 UV가 바뀐 상의와 모자만 새로 받습니다. */
export const closetThumbnail = (slot: Slot, id: Look[Slot]) => {
  const outfit = slot === 'top' || slot === 'bottom' || slot === 'shoe';
  const name = outfit ? slot + '-' + id : id;
  let version = 'v1';
  if ((slot === 'top' || slot === 'head') && revisedFabric.has(id)) version = 'v5';
  else if (slot === 'hair') version = 'v4';
  else if (slot === 'top' && !isOnePiece(id)) version = 'v2';
  else if (outfit) version = 'v3';
  return '/models/closet/' + version + '/thumbs/' + name + '.webp';
};

const storageKey = 'chaen.character.v1';
const slots = Object.keys(choices) as (keyof Look)[];

/** 예전에 저장한 조합에서 사라진 파츠만 기본값으로 되돌립니다. 서버와 비공개 브라우징에서도 안전하게 엽니다. */
export const readLook = (storage?: Pick<Storage, 'getItem'>): Look => {
  try {
    const stored = JSON.parse((storage ?? window.localStorage).getItem(storageKey) ?? 'null');
    // D2의 롤업 청바지는 기본 데님과 같은 모델입니다. 예전 겨울 부츠를 복원할 때만 원래 ID를 씁니다.
    const winterJeans = (stored?.bottom ?? stored?.outfit) === 'D2';
    const look = Object.fromEntries(
      slots.map(slot => {
        if (slot === 'bottom' && winterJeans) return [slot, '00'];
        // 한 벌씩 저장하던 기존 버전도 사용자가 입혀 둔 모습으로 연다.
        const value =
          stored?.[slot] ?? (slot === 'top' || slot === 'bottom' ? stored?.outfit : undefined);
        return [
          slot,
          (choices[slot] as readonly unknown[]).includes(value) ? value : defaultLook[slot],
        ];
      }),
    ) as Look;
    // 신발을 분리하기 전에는 화면에 보이는 하의에 양말과 신발도 들어 있었다.
    const previous = wornBottom(look);
    if (stored?.shoe === undefined && previous !== 'S03')
      look.shoe = winterJeans && !isOnePiece(look.top) ? 'D2' : previous;
    return look;
  } catch {
    return defaultLook;
  }
};

/** 선택한 파츠 ID만 브라우저 한 곳에 저장하고 저장소 접근 실패를 화면에 알립니다. */
export const saveLook = (look: Look, storage?: Pick<Storage, 'setItem'>) => {
  try {
    (storage ?? window.localStorage).setItem(storageKey, JSON.stringify(look));
    return true;
  } catch {
    return false;
  }
};

/**
 * 첫 방문에는 완성된 세 모습 중 하나만 받습니다. 상·하의와 신발을 한 벌로 맞춰
 * 공용 몸 외에 의상 파일은 최대 한 개만 요청하고, 꾸미기에서는 모든 부위를 따로 고릅니다.
 */
const firstLooks = [
  defaultLook,
  {
    ...defaultLook,
    hair: 'H15',
    eyes: 'E05',
    brows: 'B04',
    mouth: 'M01',
    head: 'none',
    glasses: 'G02',
    top: 'D4',
    bottom: 'D4',
    shoe: 'D4',
    hairColor: 'black',
    eyeColor: 'hazel',
  },
  {
    ...defaultLook,
    hair: 'H13',
    eyes: 'E03',
    brows: 'B03',
    mouth: 'M03',
    head: 'T01',
    top: 'D1',
    bottom: 'D1',
    shoe: 'D1',
    hairColor: 'honey',
  },
] as const satisfies readonly Look[];

/** 첫 방문 세 착장에 필요한 표정만 공용 파일에 포함합니다. */
export const initialFaceNames: ReadonlySet<string> = new Set(firstLooks.flatMap(faceNames));

/** 저장소를 막은 브라우저에서도 장소를 옮길 때마다 모습이 바뀌지 않게 이번 방문 동안 기억합니다. */
let visitorLook: Look | undefined;

/**
 * 장면과 편집기를 열 때 입을 모습입니다. 저장한 적이 없으면 무작위로 골라 저장합니다.
 *
 * @returns 저장한 모습이나, 이번에 처음 고른 모습입니다.
 */
export const openLook = (): Look => {
  try {
    if (window.localStorage.getItem(storageKey) !== null) return readLook();
  } catch {
    // 읽지 못하면 처음 온 사람으로 봅니다.
  }
  if (!visitorLook) {
    visitorLook = { ...pickOne(firstLooks) };
    saveLook(visitorLook);
  }
  return visitorLook;
};

const pickOne = <T>(pool: readonly T[]) => pool[Math.floor(Math.random() * pool.length)];

/** 서로 겹치는 모자와 머리핀은 같은 슬롯에서 한 가지만 고릅니다. */
export const randomLook = (): Look =>
  Object.fromEntries(slots.map(slot => [slot, pickOne<string>(choices[slot])])) as Look;
