import {
  buildVillageShapes,
  type VillageShapeInput,
} from '@/widgets/village/model/playcanvas/village-shapes';

/** 정점과 인덱스의 소유권을 장면에 넘깁니다. 전송 뒤에는 배열을 다시 읽지 않습니다. */
self.onmessage = ({ data }: MessageEvent<VillageShapeInput>) => {
  const shapes = buildVillageShapes(data);
  const buffers = Object.values(shapes).flatMap(batch =>
    Object.values(batch).map(array => array.buffer),
  );
  self.postMessage(shapes, { transfer: buffers });
};
