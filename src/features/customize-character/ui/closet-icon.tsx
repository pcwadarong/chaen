const paths = {
  undo: 'M3 10l5-5M3 10l5 5M3 10h11a6 6 0 0 1 0 12h-1',
  redo: 'M21 10l-5-5m5 5-5 5m5-5H10a6 6 0 0 0 0 12h1',
  random:
    'M3 7q0-4 4-4h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4ZM7.5 7.5h.1m8.9 0h.1M12 12h.1m-4.6 4.5h.1m8.9 0h.1',
  check: 'm5 12 4.5 4.5L19 7',
  hair: 'M7 20H5q-3 0-3-3l1-6a9 9 0 0 1 18 0l1 6q0 3-3 3h-2M6 12q5-1 8-6 0 5 4 6v2a6 6 0 0 1-12 0Z',
  face: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM8.5 10v1m7-1v1m-7 3.5q3.5 4 7 0',
  outfit: 'M8 3Q12 9 16 3l6 3-2 6-3-1v10H7V11l-3 1-2-6Z',
  accessories:
    'M10 10C6 6 1 3 2 12s4 4 8 2m4-4c4-4 9-7 8 2s-4 4-8 2M10 10q2-1 4 0v4q-2 1-4 0Zm1 5-3 6m5-6 3 6',
  zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6',
  full: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10h6',
  wave: 'M6 13 3 8q-.5-2 2-2l4 6-4-8q0-2 2.5-1l4 8-2.5-8q1-2 2.5-.5l3 8-1-5q1-2 2.5 0l2 8 1-3q2-2 3 .5l-2 6c-2 7-12 7-14-4ZM2 15q0 4 4 7m13-19 2 3',
  none: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6 6l12 12',
};
/** 이름은 각 버튼이 제공하고 아이콘은 시각적 구분에만 씁니다. */
export const ClosetIcon = ({ name, size = 21 }: { name: keyof typeof paths; size?: number }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={name === 'check' ? 2.6 : name === 'random' ? 2.25 : 1.85}
  >
    <path d={paths[name]} />
  </svg>
);
