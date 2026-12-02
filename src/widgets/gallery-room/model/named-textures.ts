import type { Texture } from 'three';

/** 이름을 붙여 묶은 텍스처 경로입니다. 묶음 안에 묶음을 둘 수 있고, 비워 둔 자리는 받지 않습니다. */
export type TexturePathTree = { readonly [key: string]: string | TexturePathTree | undefined };

/** 경로 하나, 또는 묶음 하나를 받은 결과입니다. */
type NamedTexture<V> = V extends string
  ? Texture
  : V extends TexturePathTree
    ? NamedTextures<V>
    : undefined;

/** 경로 묶음과 같은 모양으로, 경로 자리에 받은 텍스처가 든 묶음입니다. */
export type NamedTextures<T extends TexturePathTree> = { [K in keyof T]: NamedTexture<T[K]> };

/**
 * 묶음의 경로를 적힌 순서대로 펼칩니다. 텍스처를 한 번에 받는 로더에 넘길 목록입니다.
 *
 * @param tree 이름을 붙여 묶은 경로입니다.
 * @returns 적힌 순서대로 펼친 경로 목록입니다. 같은 묶음이면 늘 같은 순서입니다.
 */
export const listTexturePaths = (tree: TexturePathTree): string[] =>
  Object.values(tree).flatMap(value => {
    if (value === undefined) return [];

    return typeof value === 'string' ? [value] : listTexturePaths(value);
  });

/**
 * 펼친 목록으로 받은 텍스처를 묶음의 이름으로 되돌립니다. 순서로 꺼내 쓰다 자리를 헷갈리지 않게 합니다.
 *
 * @param tree `listTexturePaths`에 넘겼던 묶음입니다.
 * @param textures 그 목록의 순서대로 받은 텍스처입니다.
 * @returns 경로 자리에 텍스처가 든, 묶음과 같은 모양의 객체입니다.
 * @throws 텍스처 수가 경로 수와 다르면 오류를 냅니다. 어긋난 채로 쓰면 다른 자리의 빛이 조용히 입혀집니다.
 */
export const nameTextures = <T extends TexturePathTree>(
  tree: T,
  textures: readonly Texture[],
): NamedTextures<T> => {
  const count = listTexturePaths(tree).length;
  if (textures.length !== count)
    throw new Error(`텍스처 ${count}장이 필요한데 ${textures.length}장을 받았습니다.`);

  let index = 0;
  /** 묶음을 같은 순서로 돌며 경로 자리에 텍스처를 넣습니다. */
  const fill = (node: TexturePathTree): Record<string, unknown> =>
    Object.fromEntries(
      Object.entries(node).map(([key, value]) => {
        if (value === undefined) return [key, undefined];
        if (typeof value !== 'string') return [key, fill(value)];

        const texture = textures[index];
        index += 1;
        return [key, texture];
      }),
    );

  return fill(tree) as NamedTextures<T>;
};
