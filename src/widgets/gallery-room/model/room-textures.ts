import type { DrawTexture } from '@/shared/lib/canvas/draw-texture';

/**
 * 두 태블릿의 화면은 50×31cm입니다. UV의 왼쪽 위가 (0, 0)이고 아래쪽으로 v가 커집니다.
 * 화면 전체가 그리기 영역이므로 색상 견본도 밑그림과 함께 지울 수 있습니다.
 */
export const TABLET_SIZE = { width: 400, height: 248 } as const;

/** 대기 중인 태블릿에 종이와 고양이 밑그림을 그립니다. 두 화면이 한 텍스처를 공유합니다. */
export const drawTabletScreen: DrawTexture = (context, width, height) => {
  context.fillStyle = '#fff5df';
  context.fillRect(0, 0, width, height);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 6;
  context.strokeStyle = '#526480';

  // 귀와 볼, 코끝에 색을 얹고 한 줄로 얼굴의 외곽을 잇습니다.
  context.fillStyle = '#e6a46b';
  context.fill(new Path2D('M109 118 L114 48 Q119 35 170 82 Q155 121 109 118 Z'));
  context.fill(new Path2D('M253 86 Q292 41 301 51 L308 122 Q271 123 253 86 Z'));
  context.stroke(
    new Path2D(
      'M110 116 Q108 57 115 47 Q123 37 168 81 Q207 71 253 84 Q291 39 300 50 Q307 61 307 120 C365 232 48 232 110 116 Z',
    ),
  );
  context.stroke(
    new Path2D(
      'M154 137 Q164 149 175 136 M239 136 Q249 149 260 137 M190 158 Q200 169 207 155 Q215 169 225 158',
    ),
  );
  context.stroke(
    new Path2D('M122 150 L78 144 M125 166 L85 177 M293 151 L338 143 M291 166 L334 176'),
  );
  context.fillStyle = '#526480';
  context.fill(new Path2D('M199 146 L216 146 L207 157 Z'));
  ['#526480', '#e6a46b', '#da796d', '#86a493'].forEach((color, index) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(26, 29 + index * 32, 11, 0, Math.PI * 2);
    context.fill();
  });
};
