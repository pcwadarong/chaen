import { redirect } from 'react-router';

/** 사진 관리는 갤러리로 합쳐졌습니다. 예전 주소로 들어와도 같은 자리로 보냅니다. */
export const loader = () => redirect('/admin/gallery?hall=photo');
