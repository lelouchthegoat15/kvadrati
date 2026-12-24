// Player pieces: a dark ink shape first, light parts on top, one accent.
import type { JSX } from 'react';
import type { TokenId } from '../../../shared/types.ts';

const INK = '#0f252e';
const INK2 = '#48626c';
const WHITE = '#f4f6f2';
const GREY = '#aebcb8';
const LAMP = '#ffc23d';
const BRICK = '#ee5a3c';
const BLUE = '#4cb8e0';

export const TOKENS: Record<TokenId, JSX.Element> = {
  pigeon: (
    <>
      <path fill={BRICK} d="M27 48h4v9h7v4H27zM37 46h4v11h7v4H37z" />
      <path fill={INK} d="M34 4h14l5 5v17l-3 14-10 10H20L2 54l2-8 14-6 13-18z" />
      <path fill={GREY} d="M18 40l15-14 9 4-4 12-8 4H12z" />
      <path fill={INK2} d="M24 34.5l4-3.7 7 13-5 2.2zM16 41l4-3 5 8h-6z" />
      <path fill="#3fd29b" d="M32 20l21-2v5l-23 2z" />
      <path fill={WHITE} d="M53 10l9 5-9 4z" />
      <path fill={LAMP} d="M42 9h6v6h-6z" />
      <path fill={INK} d="M44 11h2v2h-2z" />
    </>
  ),
  cat: (
    <>
      <path fill={INK} d="M10 3l12 8h14l12-8v26l-6 7 6 10h4V32h9v24l-5 6H12V48l5-12-7-7z" />
      <path fill={WHITE} d="M23 39h12l4 12v11H19V51z" />
      <path fill={GREY} d="M28 50h2v12h-2z" />
      <path fill={LAMP} d="M15 17h10v8H15zM33 17h10v8H33z" />
      <path fill={INK} d="M19 17h3v8h-3zM36 17h3v8h-3z" />
      <path fill={BRICK} d="M26 27h6l-3 4z" />
      <path fill={WHITE} d="M52 32h9v6h-9z" />
    </>
  ),
  dog: (
    <>
      <path fill={INK} d="M2 14h7l5 12h20l2-18h14l4 6h8v11l-4 4H48v32h-9V46H22v15h-9V40L6 32z" />
      <path fill={INK2} d="M30 8h10v18l-5 5-7-5z" />
      <path fill={LAMP} d="M31 16h7v7h-7z" />
      <path fill={WHITE} d="M53 19h9v6l-4 4h-9zM39 34h9v14l-9-4zM13 55h9v6h-9zM39 55h9v6h-9z" />
      <path fill={INK} d="M58 14h4v5h-4z" />
      <path fill={WHITE} d="M46 12h4v4h-4z" />
    </>
  ),
  ac: (
    <>
      <path fill={INK} d="M2 10h60v40H2zM8 50h8v6H8zM48 50h8v6h-8z" />
      <path fill={WHITE} d="M6 14h52v32H6z" />
      <path fill={GREY} d="M6 42h52v4H6zM44 14h14v28H44z" />
      <circle cx="25" cy="29" r="14" fill={INK} />
      <path fill={WHITE} d="M23 17h6l-2 10zM37 27v6l-10-2zM27 41h-6l2-10zM13 31v-6l10 2z" />
      <path fill={LAMP} d="M22 26h6v6h-6z" />
      <path fill={INK} d="M47 18h8v3h-8zM47 24h8v3h-8zM47 30h8v3h-8z" />
      <path fill={BLUE} d="M29 52h6v5h-6zM29 59h6v4h-6z" />
    </>
  ),
  dish: (
    <>
      <path fill={INK} d="M22 40h9v14h11v8H12v-8h10z" />
      <g transform="rotate(-38 28 26)">
        <ellipse cx="25" cy="26" rx="16" ry="25" fill={INK} />
        <ellipse cx="29" cy="26" rx="11" ry="21" fill={WHITE} />
        <path fill={GREY} d="M29 5a11 21 0 0 1 0 42a24 24 0 0 0 0-42z" />
        <path fill={INK} d="M28 24h22v4H28z" />
        <path fill={BRICK} d="M48 20h9v12h-9z" />
      </g>
    </>
  ),
  cone: (
    <>
      <path fill={INK} d="M23 2h18l12 48h9v12H2V50h9z" />
      <path fill="#ff7a2f" d="M27 6h10l2.5 10h-15zM21.5 28h21l2.5 10H19z" />
      <path fill={WHITE} d="M24 18h16l2 8H22zM18.5 40h27l2.5 10H16z" />
      <path fill={INK2} d="M7 54h50v3H7z" />
    </>
  ),
  scooter: (
    <>
      <path fill={INK} d="M36 3h16v6h-5l7 36h-7l-4-22-9 23v5H12v-9h16l12-26-2-7h-2z" />
      <path fill={BRICK} d="M30 2h12v8H30z" />
      <path fill={LAMP} d="M10 38h18v5H10z" />
      <circle cx="12" cy="52" r="10" fill={INK} />
      <circle cx="51" cy="52" r="10" fill={INK} />
      <circle cx="12" cy="52" r="5" fill={WHITE} />
      <circle cx="51" cy="52" r="5" fill={WHITE} />
    </>
  ),
  washer: (
    <>
      <path fill={INK} d="M6 2h52v57h-4v3H44v-3H20v3H10v-3H6z" />
      <path fill={WHITE} d="M10 6h44v49H10z" />
      <path fill={GREY} d="M10 6h44v10H10z" />
      <path fill={INK} d="M13 9h14v4H13z" />
      <path fill={BRICK} d="M46 8h5v6h-5z" />
      <path fill={LAMP} d="M38 8h5v6h-5z" />
      <circle cx="32" cy="35" r="17" fill={INK} />
      <circle cx="32" cy="35" r="11.5" fill={WHITE} />
      <path fill={BLUE} d="M20.6 34l6-3 6 4 10.8-3a11.5 11.5 0 1 1-22.8 2z" />
    </>
  ),
  chair: (
    <>
      <path fill={INK} d="M15 2h34l4 22h6v8h-4l5 30H49l-3-16H18l-3 16H4l5-30H5v-8h6z" />
      <path fill={WHITE} d="M19 6h26l4 27H15z" />
      <path fill={INK} d="M22 11h4v18h-5zM30 11h4v18h-4zM38 11h4l1 18h-5z" />
      <path fill={GREY} d="M14 35h36l2 7H12z" />
      <path fill={WHITE} d="M7 26h8v4H7zM49 26h8v4h-8zM10 46h5l-2 12H8zM49 46h5l2 12h-5z" />
      <path fill={BRICK} d="M27 36h10v5H27z" />
    </>
  ),
  cart: (
    <>
      <path fill={INK} d="M10 6h6l3 8h43l-7 28H24l1 5h30v5H19L11 12h-1z" />
      <path fill={BRICK} d="M1 4h13v8H1z" />
      <path fill={WHITE} d="M20 18h9v8h-7zM32 18h9v8h-9zM44 18h12l-2 8H44zM22.5 29H29v9h-4.5zM32 29h9v9h-9zM44 29h9l-2 9h-7z" />
      <circle cx="25" cy="56" r="6.5" fill={INK} />
      <circle cx="50" cy="56" r="6.5" fill={INK} />
      <path fill={LAMP} d="M23 54h4v4h-4zM48 54h4v4h-4z" />
    </>
  ),
  drill: (
    <>
      <path fill={INK} d="M4 8h34v4h8v4h16v6H46v4h-8v6H24l-2 14h4v15H5V46h3l2-14H4z" />
      <path fill="#ff7a2f" d="M8 12h26v8H8z" />
      <path fill={INK2} d="M8 20h26v8H8z" />
      <path fill={WHITE} d="M11 15h3v9h-3zM17 15h3v9h-3zM23 15h3v9h-3zM38 15h5v8h-5z" />
      <path fill={LAMP} d="M9 50h13v7H9z" />
      <path fill={BRICK} d="M20 32h5v8h-6z" />
      <path fill={INK} d="M53 13h3v12h-3z" />
    </>
  ),
  router: (
    <>
      <path fill={INK} d="M6 4h7v32H6zM28.5 2h7v34h-7zM51 4h7v32h-7zM2 34h60v20H2zM8 54h10v6H8zM46 54h10v6H46z" />
      <path fill={WHITE} d="M6 38h52v7H6z" />
      <path fill={GREY} d="M6 45h52v5H6z" />
      <path fill={BRICK} d="M6 4h7v6H6zM28.5 2h7v6h-7zM51 4h7v6h-7z" />
      <path fill="#1d9b6c" d="M11 41h6v6h-6zM21 41h6v6h-6zM31 41h6v6h-6z" />
      <path fill={INK} d="M42 41h12v6H42z" />
    </>
  ),
  cactus: (
    <>
      <path fill={INK} d="M22 8l5-5h10l5 5v16h5V14h12v17l-6 7H42v8h9v8h-3l-3 9H19l-3-9h-3v-8h9v-2H12l-7-7V18h12v12h5z" />
      <path fill="#2f9e68" d="M26 10l2-3h8l2 3v36H26zM9 22h4v12h13v6H13l-4-4zM38 28h13V18h4v12l-3 4H38z" />
      <path fill={WHITE} d="M28 14h3v3h-3zM33 21h3v3h-3zM28 28h3v3h-3zM33 35h3v3h-3zM10 26h2v3h-2zM52 22h2v3h-2z" />
      <path fill={BRICK} d="M17 48h30v4H17zM20 54h24l-2 5H22z" />
      <path fill={LAMP} d="M27 1h10v7H27z" />
    </>
  ),
  tv: (
    <>
      <path fill={INK} d="M17 1l5-1 9 13h3l9-12 5 2-8 10h22v42H54v7h-8v-7H18v7h-8v-7H2V13h23z" />
      <path fill={BRICK} d="M6 17h52v34H6z" />
      <path fill={INK} d="M9 20h34v28H9z" />
      <path fill={WHITE} d="M12 23h7v22h-7z" />
      <path fill={LAMP} d="M19 23h7v22h-7z" />
      <path fill={BLUE} d="M26 23h7v22h-7z" />
      <path fill={INK2} d="M33 23h7v22h-7z" />
      <path fill={WHITE} d="M47 21h7v7h-7zM47 31h7v7h-7z" />
      <path fill={INK} d="M47 42h7v2h-7zM47 46h7v2h-7z" />
    </>
  ),
  umbrella: (
    <>
      <path fill={INK} d="M29 1h6v6l15 6 12 16v7H35v17h-4v1h-2V36H2v-7l12-16 15-6zM35 36v20l-5 7h-9l-5-6v-6h6v4l2 2h3l2-3V36z" />
      <path fill={WHITE} d="M27 11L17 31H6l10-14z" />
      <path fill={BRICK} d="M32 10l10 21H22z" />
      <path fill={WHITE} d="M37 11l11 6 10 14H47z" />
      <path fill={LAMP} d="M16 51h6v5h-6z" />
    </>
  ),
  key: (
    <>
      <g transform="translate(35 31) rotate(45) scale(.92) translate(-30 -32)">
        <path fill={INK} d="M-3 18h28v9h37v11h-5v9h-7v-9h-5v6h-7v-6H25v8H-3z" />
        <path fill={WHITE} d="M1 22h20v20H1z" />
        <path fill={INK} d="M4 27h9v10H4z" />
        <path fill={GREY} d="M25 30h33v3H25z" />
      </g>
      <path fill={INK} d="M7 28h5v8h9v26H2V36h5z" />
      <path fill={LAMP} d="M6 40h11v18H6z" />
      <path fill={BRICK} d="M6 40h11v5H6z" />
    </>
  ),
};
