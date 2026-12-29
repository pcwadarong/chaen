import { data, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import ActionPopoverTestPage from '@/app/[locale]/test/action-popover/page';
import CommentComposeTestPage from '@/app/[locale]/test/comment-compose/page';
import DetailArchiveTestPage from '@/app/[locale]/test/detail-archive/page';
import GalleryLobbyTestPage from '@/app/[locale]/test/gallery-lobby/page';
import GalleryRoomTestPage from '@/app/[locale]/test/gallery-room/page';
import GlobalNavScrollTestPage from '@/app/[locale]/test/global-nav-scroll/page';
import HomeHeroInteractionHintTestPage from '@/app/[locale]/test/home-hero-interaction-hint/page';
import HomeHeroSceneTestPage from '@/app/[locale]/test/home-hero-scene/page';
import ImageViewerModalTestPage from '@/app/[locale]/test/image-viewer-modal/page';
import MobileProjectSheetTestPage from '@/app/[locale]/test/mobile-project-sheet/page';
import ModalTestPage from '@/app/[locale]/test/modal/page';
import OfficeTestPage from '@/app/[locale]/test/office/page';
import PdfDownloadPopoverTestPage from '@/app/[locale]/test/pdf-download-popover/page';
import PopoverTestPage from '@/app/[locale]/test/popover/page';
import ProjectDownloadPageTestRoute from '@/app/[locale]/test/project-download-page/page';
import ProjectLabTestPage from '@/app/[locale]/test/project-lab/page';
import ResumeDownloadPageTestRoute from '@/app/[locale]/test/resume-download-page/page';
import SlideOverTestPage from '@/app/[locale]/test/slide-over/page';
import TooltipTestPage from '@/app/[locale]/test/tooltip/page';
import VillageTestPage from '@/app/[locale]/test/village/page';

/**
 * 브라우저 테스트가 여는 연습용 화면입니다. 주소의 마지막 칸이 열쇠입니다.
 * 이 경로는 테스트 빌드에서만 등록돼 타입 생성(+types)이 없으므로 react-router 기본 타입을 씁니다.
 */
const FIXTURES = {
  'action-popover': ActionPopoverTestPage,
  'comment-compose': CommentComposeTestPage,
  'detail-archive': DetailArchiveTestPage,
  office: OfficeTestPage,
  'project-lab': ProjectLabTestPage,
  'gallery-lobby': GalleryLobbyTestPage,
  'gallery-room': GalleryRoomTestPage,
  'global-nav-scroll': GlobalNavScrollTestPage,
  'home-hero-interaction-hint': HomeHeroInteractionHintTestPage,
  'home-hero-scene': HomeHeroSceneTestPage,
  'image-viewer-modal': ImageViewerModalTestPage,
  'mobile-project-sheet': MobileProjectSheetTestPage,
  modal: ModalTestPage,
  'pdf-download-popover': PdfDownloadPopoverTestPage,
  popover: PopoverTestPage,
  'project-download-page': ProjectDownloadPageTestRoute,
  'resume-download-page': ResumeDownloadPageTestRoute,
  'slide-over': SlideOverTestPage,
  tooltip: TooltipTestPage,
  village: VillageTestPage,
} as const;

type FixtureName = keyof typeof FIXTURES;

/**
 * 주소의 마지막 칸이 등록된 연습 화면 이름인지 확인합니다.
 *
 * @param name 주소에서 받은 화면 이름입니다.
 * @returns 등록된 이름이면 true입니다.
 */
const isFixtureName = (name: string): name is FixtureName => Object.hasOwn(FIXTURES, name);

/**
 * 연습 화면 이름을 확인하고, 없는 이름이면 404를 냅니다.
 *
 * @param args.params 주소 값입니다. `fixture`가 화면 이름입니다.
 * @returns 그릴 연습 화면 이름입니다.
 */
export const loader = ({ params }: LoaderFunctionArgs) => {
  if (!params.fixture || !isFixtureName(params.fixture)) throw data(null, { status: 404 });

  return { fixture: params.fixture };
};

/**
 * 연습 화면이 검색에 잡히지 않게 noindex를 붙입니다.
 *
 * @returns robots meta 한 줄입니다.
 */
export const meta = () => [{ content: 'noindex', name: 'robots' }];

/**
 * loader가 고른 연습 화면을 그립니다.
 *
 * @returns 이름에 맞는 연습 화면입니다.
 */
const TestFixtureRoute = () => {
  const { fixture } = useLoaderData<typeof loader>();
  const Fixture = FIXTURES[fixture];

  return <Fixture />;
};

export default TestFixtureRoute;
