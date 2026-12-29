import type { GuestbookEntry, GuestbookThreadItem } from '@/entities/guestbook/model/types';
import { GuestPage } from '@/views/guest/ui/guest-page';

const createEntry = (id: string, entry: Partial<GuestbookEntry>): GuestbookEntry => ({
  author_blog_url: null,
  author_name: '여름',
  content: '산책하다가 들렀어요. 물레방아 앞에서 한참 서 있었네요.',
  created_at: '2026-07-28T03:00:00.000Z',
  deleted_at: null,
  id,
  is_admin_author: false,
  is_content_masked: false,
  is_secret: false,
  parent_id: null,
  updated_at: '2026-07-28T03:00:00.000Z',
  ...entry,
});

const ITEMS: GuestbookThreadItem[] = [
  {
    ...createEntry('sample-1', {}),
    replies: [
      createEntry('sample-1-reply', {
        author_name: 'admin',
        content: '저도 거기가 제일 좋아요. 또 놀러 와요!',
        is_admin_author: true,
        parent_id: 'sample-1',
      }),
    ],
  },
  {
    ...createEntry('sample-2', {
      author_blog_url: 'https://example.com',
      author_name: '하키',
      content: '글 잘 읽고 가요. 연구 노트 넘기는 느낌이 좋았어요.',
    }),
    replies: [],
  },
  {
    ...createEntry('sample-3', {
      author_name: '모리',
      content: '',
      is_content_masked: true,
      is_secret: true,
    }),
    replies: [],
  },
  { ...createEntry('sample-4', { author_name: '나무' }), replies: [] },
  { ...createEntry('sample-5', { author_name: '바다' }), replies: [] },
  { ...createEntry('sample-6', { author_name: '구름' }), replies: [] },
];

/** 방명록의 목록과 쪽지를 데이터베이스 없이 확인하는 연습 화면입니다. */
const GuestbookTestPage = () => <GuestPage initialCursor={null} initialItems={ITEMS} />;

export default GuestbookTestPage;
