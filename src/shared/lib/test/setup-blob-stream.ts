// jsdom의 Blob에는 stream()이 없어, 이 함수를 쓰는 shiki가 테스트에서만 실패합니다.
if (typeof window !== 'undefined' && !('stream' in Blob.prototype)) {
  Object.defineProperty(Blob.prototype, 'stream', {
    configurable: true,
    value(this: Blob) {
      const reader = new FileReader();

      return new ReadableStream<Uint8Array>({
        start: controller => {
          reader.onload = () => {
            controller.enqueue(new Uint8Array(reader.result as ArrayBuffer));
            controller.close();
          };
          reader.onerror = () => controller.error(reader.error);
          reader.readAsArrayBuffer(this);
        },
      });
    },
  });
}
