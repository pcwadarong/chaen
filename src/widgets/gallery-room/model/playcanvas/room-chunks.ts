import type { Doorway } from '@/entities/walker/model/doorway';

/**
 * 구석과 가장자리를 다루는 셰이더 조각입니다. 빛을 받는 재질과 받지 않는 재질이 함께 씁니다.
 * `ROOM_POSITION`은 그 셰이더에서 방의 좌표를 담은 이름입니다. 쓰기 전에 정합니다.
 *
 * `room`으로 시작하는 값은 방 전체가 나눠 쓰는 값이라 그래픽 장치에 한 번만 넣습니다.
 */
export const ROOM_DECLARATION = /* glsl */ `
uniform vec3 roomBackground;
uniform vec4 roomFade;
uniform float roomFadeAmount;
uniform vec4 roomDoorway;
uniform vec4 roomBounds;
uniform float roomCut;
uniform float roomAppear;
uniform samplerCube roomCube;
`;

/** 카메라 앞 물체를 점무늬로 걷어낼 때 완전히 사라지기까지 필요한 깊이입니다. */
export const CUTAWAY_FADE_DEPTH = 0.15;

/** 걷어낼 것과 아직 나타나지 않은 것을 버립니다. */
export const ROOM_DISCARD = /* glsl */ `
#if defined(CUTAWAY) || defined(APPEAR) || defined(WALLSIDE) || defined(WALLTRIM)
  {
    /* 반투명으로 그리면 뒤의 그림과 순서가 엉켜, 점점이 버립니다. */
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    #ifdef CUTAWAY
      if (1. / gl_FragCoord.w < roomCut - dither * ${CUTAWAY_FADE_DEPTH}) discard;
    #endif
    #ifdef APPEAR
      if (roomAppear * 1.02 < dither) discard;
    #endif
    #if defined(WALLSIDE) || defined(WALLTRIM)
      /* 카메라가 옆벽 밖으로 나가면 벽은 뒷면이라 사라지는데, 걸린 액자와 띠는 남아 허공에 뜹니다. */
      float wallX = view_position.x > 0. ? roomBounds.y : roomBounds.x;
      float outside = smoothstep(abs(wallX) - .5, abs(wallX), abs(view_position.x));
      #ifdef WALLTRIM
        /* 방의 메시에는 뒷벽도 있어, 옆벽에 붙은 띠의 두께만 지우고 뒷벽은 남깁니다. */
        bool isAttached = abs(ROOM_POSITION.x - wallX) < .1 && ROOM_POSITION.z > roomBounds.z + .1;
      #else
        bool isAttached = abs(ROOM_POSITION.x - wallX) < .45;
      #endif
      if (isAttached && outside > dither) discard;
    #endif
  }
#endif
`;

/** 방의 위쪽과 앞쪽 끝을 배경색으로 덮습니다. 화면에 보일 색으로 바꾼 뒤에 섞습니다. */
export const ROOM_FADE = /* glsl */ `
#ifdef FADE
  {
    float clearance = (1. - smoothstep(roomFade.x, roomFade.y, ROOM_POSITION.y)) * (1. - smoothstep(roomFade.z, roomFade.w, ROOM_POSITION.z));
    /* 앞쪽을 반듯하게 자르고, 문간의 바닥만 네모나게 남깁니다. 값의 순서는 toDoorwayUniform에 있습니다.
       로비의 지붕은 세로 화면에서 앞쪽까지 보여, 벽 높이까지만 자릅니다. */
    if (ROOM_POSITION.z > roomDoorway.z && ROOM_POSITION.y < 5.) {
      vec2 edge = fwidth(ROOM_POSITION.xz) + .0001;
      float across = smoothstep(roomDoorway.y + edge.x, roomDoorway.y, abs(ROOM_POSITION.x - roomDoorway.x));
      float along = smoothstep(roomDoorway.w + edge.y, roomDoorway.w, ROOM_POSITION.z);
      clearance *= across * along * step(ROOM_POSITION.y, 1.5);
    }
    gl_FragColor.rgb = mix(gl_FragColor.rgb, roomBackground, (1. - clearance) * roomFadeAmount);
  }
#endif
`;

/**
 * 문간을 셰이더의 `roomDoorway`에 넣을 값으로 바꿉니다.
 *
 * @param doorway 나가는 문간입니다.
 * @returns 가운데 x, 반폭, 방이 끝나는 z, 문간이 끝나는 z입니다.
 */
export const toDoorwayUniform = ({ from, halfX, to, x }: Doorway) => [x, halfX, from, to];
