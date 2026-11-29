import { redirect } from 'next/navigation';

/** 사진 관리는 갤러리로 합쳐졌습니다. 저장해 둔 예전 주소로 들어와도 같은 자리로 보냅니다. */
const AdminPhotoRoute = () => redirect('/admin/gallery?hall=photo');

export default AdminPhotoRoute;
