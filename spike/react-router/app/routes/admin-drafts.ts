import { redirect } from 'react-router';

/** 임시저장은 콘텐츠로 합쳐졌습니다. 예전 주소로 들어와도 같은 자리로 보냅니다. */
export const loader = () => redirect('/admin/content?tab=drafts');
