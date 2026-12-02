/**
 * 코드로만 보던 사진을 공개 저장소로 옮길 때의 파일 경로입니다.
 * 화면이 옮긴 사진을 따라갈 수 있도록 작품 id로 정해집니다.
 */
export const buildUnlockedPhotoPath = (artworkId: string) => `${artworkId}-photo.jpg`;
