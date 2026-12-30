import { data, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import ActionPopoverTestPage from '../test-fixtures/action-popover';
import AdminConsoleTestPage from '../test-fixtures/admin-console';
import DetailArchiveTestPage from '../test-fixtures/detail-archive';
import GalleryCatalogTestPage from '../test-fixtures/gallery-catalog';
import GalleryLobbyTestPage from '../test-fixtures/gallery-lobby';
import GalleryRoomTestPage from '../test-fixtures/gallery-room';
import GlobalNavScrollTestPage from '../test-fixtures/global-nav-scroll';
import GuestbookTestPage from '../test-fixtures/guestbook';
import HomeHeroInteractionHintTestPage from '../test-fixtures/home-hero-interaction-hint';
import HomeHeroSceneTestPage from '../test-fixtures/home-hero-scene';
import ImageViewerModalTestPage from '../test-fixtures/image-viewer-modal';
import MobileProjectSheetTestPage from '../test-fixtures/mobile-project-sheet';
import ModalTestPage from '../test-fixtures/modal';
import OfficeTestPage from '../test-fixtures/office';
import PdfDownloadPopoverTestPage from '../test-fixtures/pdf-download-popover';
import PopoverTestPage from '../test-fixtures/popover';
import ProjectDownloadPageTestRoute from '../test-fixtures/project-download-page';
import ProjectLabTestPage from '../test-fixtures/project-lab';
import ResumeDownloadPageTestRoute from '../test-fixtures/resume-download-page';
import SlideOverTestPage from '../test-fixtures/slide-over';
import TooltipTestPage from '../test-fixtures/tooltip';
import VillageTestPage from '../test-fixtures/village';

/**
 * 브라우저 테스트가 여는 연습용 화면입니다. 주소의 마지막 칸이 열쇠입니다.
 * 이 경로는 테스트 빌드에서만 등록돼 타입 생성(+types)이 없으므로 react-router 기본 타입을 씁니다.
 */
const FIXTURES = {
  'action-popover': ActionPopoverTestPage,
  'admin-console': AdminConsoleTestPage,
  guestbook: GuestbookTestPage,
  'detail-archive': DetailArchiveTestPage,
  office: OfficeTestPage,
  'project-lab': ProjectLabTestPage,
  'gallery-catalog': GalleryCatalogTestPage,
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
