import { GalleryLobbyE2eFixture } from '@/widgets/gallery-room/ui/lobby/gallery-lobby-e2e-fixture';

/**
 * 코드와 DB 없이 갤러리 로비를 띄워 보는 화면입니다. `?doors=open&time=evening`처럼 주소로 고릅니다.
 */
const GalleryLobbyTestPage = () => <GalleryLobbyE2eFixture />;

export default GalleryLobbyTestPage;
