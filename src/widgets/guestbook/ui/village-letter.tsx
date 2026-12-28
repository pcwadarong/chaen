import React from 'react';
import { css } from 'styled-system/css';

/** 쪽지가 아직 없을 때 게시판 위의 작은 새가 편지를 들고 기다립니다. */
export const VillageLetter = () => (
  <svg aria-hidden="true" viewBox="0 0 184 152" className={letterClass}>
    <ellipse cx="92" cy="140" rx="64" ry="6" fill="#e2cf9f" />
    <g stroke="#ac7539" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M38 80 85 40Q92 34 99 40L146 80V130Q146 138 138 138H46Q38 138 38 130Z"
        fill="#d79c56"
      />
      <path
        d="M62 83C51 54 64 26 85 26Q74 11 90 21Q105 7 99 26C127 29 133 57 122 83Z"
        fill="#ffcf52"
      />
      <path d="M65 48Q76 29 89 33" fill="none" stroke="#ffea91" strokeWidth="5" />
      <path d="M47 106V69Q47 63 53 63H131Q137 63 137 69V106L92 128Z" fill="#fffdf1" />
      <path d="M62 76H120M62 86H108" stroke="#e4cfa0" />
      <path d="M38 80 92 112 146 80V131Q146 138 138 138H46Q38 138 38 131Z" fill="#f3be6a" />
      <path d="M41 135 86 104Q92 100 98 104L143 135" fill="#ffda89" />
      <path d="M92 122C72 110 86 99 92 108C98 99 112 110 92 122Z" fill="#ef8567" stroke="#c45540" />
      <path
        d="M57 58C73 54 75 78 64 77Q54 76 57 58ZM127 58C111 54 109 78 120 77Q130 76 127 58Z"
        fill="#ffcb43"
      />
      <path d="M34 47 23 37M30 58 18 56M151 47 160 34M155 58 167 54" stroke="#bf8d3c" />
    </g>
    <g fill="#51351c">
      <circle cx="78" cy="47" r="3.4" />
      <circle cx="106" cy="47" r="3.4" />
    </g>
    <path d="M84 52Q92 46 100 52L92 58Z" fill="#e7802e" />
    <path d="M70 54h5m34 0h5" stroke="#f69563" strokeWidth="5" strokeLinecap="round" />
  </svg>
);
const letterClass = css({ width: '[9rem]', maxWidth: 'full', mb: '3' });
