import { GalleryRoomE2eFixture } from '@/widgets/gallery-room/ui/gallery-room-e2e-fixture';

/**
 * DB와 이미지 서버 없이 갤러리 방을 띄워 보는 화면입니다.
 * `?hall=commission&time=evening`처럼 주소로 고릅니다.
 */
const GalleryRoomTestPage = () => <GalleryRoomE2eFixture />;

export default GalleryRoomTestPage;
