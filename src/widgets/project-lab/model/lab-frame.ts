import type { ProjectListItem } from '@/entities/project/model/types';
import type { NotebookPage } from '@/widgets/project-lab/model/notebook-page';

/** React의 버튼, 안내 문구와 콜백을 제외한 실제 장면의 입력입니다. */
export type LabScene = {
  atDesk: boolean;
  reading: boolean;
  page: NotebookPage | null;
  bleed: number;
  reduced: boolean;
  disks: readonly ProjectListItem[];
  selected: number;
  aim: { yaw: number; pitch: number };
};

/** 그림자를 만드는 물체와 카메라가 그대로면, 글이 바뀐 경우에만 종이를 다시 그립니다. */
export const labChange = (last: LabScene | undefined, next: LabScene) => {
  if (last === next) return 'idle';
  if (
    !last ||
    last.atDesk !== next.atDesk ||
    last.bleed !== next.bleed ||
    last.reduced !== next.reduced ||
    last.reading !== next.reading ||
    last.disks !== next.disks ||
    last.selected !== next.selected ||
    last.aim.yaw !== next.aim.yaw ||
    last.aim.pitch !== next.aim.pitch
  )
    return 'scene';
  return last.page !== next.page && next.reading ? 'paper' : 'idle';
};
