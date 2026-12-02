/* @vitest-environment node */

import { Texture } from 'three';

import { listTexturePaths, nameTextures } from '@/widgets/gallery-room/model/named-textures';

const PATHS = {
  light: { room: '/light_room', props: '/light_props' },
  lamp: { room: '/lamp_room' },
} as const;

describe('nameTextures', () => {
  it('펼친 목록의 순서대로 받은 텍스처면, 각 텍스처가 자기 경로의 이름 자리에 들어가야 한다', () => {
    const list = listTexturePaths(PATHS);
    const textures = list.map(path => Object.assign(new Texture(), { name: path }));
    const named = nameTextures(PATHS, textures);

    expect(list).toEqual(['/light_room', '/light_props', '/lamp_room']);
    expect(named.light.room.name).toBe('/light_room');
    expect(named.light.props.name).toBe('/light_props');
    expect(named.lamp.room.name).toBe('/lamp_room');
  });

  it('비워 둔 경로가 있으면, 받지 않고 그 자리를 비워 두어야 한다', () => {
    const paths = { light: '/light', backdrop: undefined };
    const named = nameTextures(paths, [new Texture()]);

    expect(listTexturePaths(paths)).toEqual(['/light']);
    expect(named.backdrop).toBeUndefined();
  });

  it('텍스처 수가 경로 수와 다르면, 다른 자리의 빛을 입히지 않게 오류를 내야 한다', () => {
    expect(() => nameTextures(PATHS, [new Texture()])).toThrow('3장');
  });
});
