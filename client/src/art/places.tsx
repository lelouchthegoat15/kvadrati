// Corners, decks, transport, companies. Transparent: they sit on light tiles and on dark panels,
// so silhouettes use mid tones instead of near-white or ink.
import type { JSX } from 'react';

const INK = '#0f252e';
const PETROL = '#2f6b7d';
const STEEL = '#6d909b';
const CON = '#cdd6d2';
const CON2 = '#aebcb8';
const PAPER = '#f4f6f2';
const LAMP = '#ffc23d';
const AMBER = '#d99112';
const BRICK = '#ee5a3c';
const MINT = '#2fb583';
const BLUE = '#3f9fd0';
const DEEP = '#2878a3';

export const PLACES: Record<string, JSX.Element> = {
  start: (
    <>
      <path fill="#146954" d="M2 21H33V6L62 30V34L33 58V44H2Z" />
      <path fill={MINT} d="M2 21H33V6L62 30 33 54V40H2Z" />
      <path fill="#269c76" d="M2 30H62L33 54V40H2Z" />
      <path fill="#80dcb5" d="M2 21H33V6L36 9V24H2Z" />
    </>
  ),
  lift: (
    <>
      <path fill={PETROL} d="M6 2h52v60H6z" />
      <path fill={INK} d="M12 12h40v50H12z" />
      <path fill={LAMP} d="M12 12h40v24H12z" />
      <path fill="#ffe3a1" d="M12 12h40v4H12z" />
      <path fill={INK} d="M26 12h5v20h-5zM34 12h5v20h-5z" />
      <path fill={BRICK} d="M23 31h8v5h-8zM34 31h8v5h-8z" />
      <path fill={STEEL} d="M12 36h40v6H12z" />
      <path fill={CON} d="M12 12h9v50h-9zM43 12h9v50h-9z" />
      <path fill={CON2} d="M18 12h3v50h-3zM43 12h3v50h-3z" />
      <path fill={INK} d="M26 4h12v6H26z" />
      <path fill={BRICK} d="M30 5h4v4h-4z" />
    </>
  ),
  stairs: (
    <>
      <path fill={PETROL} d="M2 62V50h14V38h14V26h14V14h18v48z" />
      <path fill="#245463" d="M16 62V50h14V38h14V26h18v36z" />
      <path fill={CON} d="M2 48h16v5H2zM16 36h16v5H16zM30 24h16v5H30zM44 12h18v5H44z" />
      <path fill={BRICK} d="M4 26L44 -8v7L4 33z" />
      <path fill={STEEL} d="M6 30h4v18H6zM20 18h4v18h-4zM34 7h4v17h-4z" />
      <path fill={LAMP} d="M48 36h9v11h-9z" />
    </>
  ),
  holiday: (
    <>
      <circle cx="50" cy="13" r="11" fill={LAMP} />
      <path fill={AMBER} d="M44 20h5L30 48h-6zM4 4h5l17 44h-5zM33 4h5l17 44h-5z" />
      <path fill={BRICK} d="M7 6h28l14.5 37h-28z" />
      <path fill={CON} d="M12.6 6h5.6l14.5 37h-5.6zM23.8 6h5.6l14.5 37h-5.6z" />
      <path fill={AMBER} d="M3 3h36v5H3zM19 41h37v5H19z" />
      <path fill={PETROL} d="M2 47h60v6H2zM4 53h5v11H4zM15 53h5v11h-5zM26 53h5v11h-5zM37 53h5v11h-5zM48 53h5v11h-5zM57 53h5v11h-5z" />
      <path fill={STEEL} d="M2 47h60v2H2z" />
    </>
  ),
  goToLift: (
    <>
      <path fill={STEEL} d="M10 2h44v60H10z" />
      <path fill={CON} d="M10 2h40v56H10z" />
      <path fill={INK} d="M16 6h28v7H16z" />
      <path fill={BRICK} d="M20 8h3v3h-3zM26 8h3v3h-3zM32 8h3v3h-3z" />
      <path fill={AMBER} d="M16 17h28v21H16z" />
      <path fill={LAMP} d="M16 17h28v18H16z" />
      <path fill={INK} d="M30 19l9 9h-5v5h-8v-5h-5z" />
      <path fill={PETROL} d="M16 41h28v13H16z" />
      <path fill={STEEL} d="M30 52l-7-7h14z" />
    </>
  ),
  phone: (
    <>
      <path fill={STEEL} d="M8 2h34v60H8z" />
      <path fill={INK} d="M11 7h28v46H11z" />
      <path fill={CON} d="M21 56h8v3h-8z" />
      <path fill={PETROL} d="M14 11h16v7H14zM14 40h20v7H14z" />
      <path fill={LAMP} d="M20 18h42v20H38l-8 9v-9H20z" />
      <path fill={INK} d="M26 23h30v4H26zM26 30h18v4H26z" />
    </>
  ),
  chat: (
    <>
      <path fill={STEEL} d="M2 4h11v11H2z" />
      <path fill={PETROL} d="M16 2h40v16H22l-6 5z" />
      <path fill={CON} d="M22 8h26v4H22z" />
      <path fill={BRICK} d="M51 24h11v11H51z" />
      <path fill={LAMP} d="M8 22h40v21l-6-5H8z" />
      <path fill={INK} d="M14 28h24v4H14z" />
      <path fill={MINT} d="M2 45h11v11H2z" />
      <path fill={PETROL} d="M16 42h46v16H22l-6 5z" />
      <path fill={CON} d="M23 48h5v5h-5zM33 48h5v5h-5zM43 48h5v5h-5z" />
    </>
  ),
  airport: (
    <g transform="translate(32 32) rotate(45) scale(.86) translate(-32 -29)">
      <path fill={DEEP} d="M27 22L-1 40v7l28-7zM37 22l28 18v7l-28-7z" />
      <path fill={BRICK} d="M28 50L17 59v5l15-4 15 4v-5l-11-9z" />
      <path fill={BLUE} d="M32 -7l6 9v52l-6 8-6-8V2z" />
      <path fill={DEEP} d="M32 -7l6 9v52l-6 8z" />
      <path fill={INK} d="M28 3h8v5h-8z" />
      <path fill={LAMP} d="M8 33h5v9H8zM51 33h5v9h-5z" />
    </g>
  ),
  metro: (
    <>
      <path fill={STEEL} d="M16 48h7L12 63H4zM41 48h7l12 15h-8zM14 56h36v3H14z" />
      <path fill={DEEP} d="M14 2h36l5 7v42H9V9z" />
      <path fill={BLUE} d="M14 2h36l3 5H11z" />
      <path fill={LAMP} d="M24 5h16v5H24z" />
      <path fill={INK} d="M14 14h16v16H14zM34 14h16v16H34z" />
      <path fill={STEEL} d="M14 26l12-12h4L14 30zM34 26l12-12h4L34 30z" />
      <path fill={CON} d="M9 34h46v6H9z" />
      <path fill={LAMP} d="M13 42h8v6h-8zM43 42h8v6h-8z" />
      <path fill={INK} d="M26 43h12v8H26z" />
    </>
  ),
  bus: (
    <>
      <path fill="#1f8a63" d="M2 10h56l4 20v22H2z" />
      <path fill={MINT} d="M2 10h56l4 20v4H2z" />
      <path fill={INK} d="M6 16h11v14H6zM20 16h11v14H20zM48 16h8l3 14H48z" />
      <path fill={LAMP} d="M34 16h11v32H34z" />
      <path fill={INK} d="M39 16h1.5v32H39z" />
      <path fill={LAMP} d="M57 39h5v6h-5z" />
      <path fill={CON} d="M2 38h29v3H2z" />
      <circle cx="16" cy="52" r="8" fill={INK} />
      <circle cx="51" cy="52" r="8" fill={INK} />
      <path fill={CON} d="M13 49h6v6h-6zM48 49h6v6h-6z" />
    </>
  ),
  power: (
    <>
      <path fill={STEEL} d="M27 0h10v8H27zM27 58h10v6H27z" />
      <path fill={PETROL} d="M8 6h48v54H8z" />
      <path fill="#245463" d="M50 6h6v54h-6z" />
      <path fill={LAMP} d="M34 11L16 36h12l-4 19 20-27H32l6-17z" />
      <path fill={CON} d="M48 28h4v9h-4z" />
    </>
  ),
  water: (
    <>
      <path fill={BRICK} d="M18 2h28v7H18z" />
      <path fill={STEEL} d="M29 9h7v9h-7zM2 14h9v24H2z" />
      <path fill={CON2} d="M11 18h36l11 10v14H43v-7H11z" />
      <path fill={STEEL} d="M11 29h32v6H11zM43 38h15v4H43z" />
      <path fill={BLUE} d="M50.5 45l7 10-3 7h-8l-3-7z" />
      <path fill={DEEP} d="M50.5 45l7 10-3 7h-4z" />
    </>
  ),
  internet: (
    <>
      <path fill={BLUE} d="M32 5l31 19-5 7-26-16L6 31l-5-7z" />
      <path fill={DEEP} d="M32 21l19 12-5 7-14-9-14 9-5-7z" />
      <path fill={LAMP} d="M25 40h14v14H25z" />
      <path fill={PETROL} d="M8 54h48v8H8z" />
      <path fill={MINT} d="M13 56h4v4h-4zM20 56h4v4h-4z" />
    </>
  ),
  parking: (
    <>
      <path fill={STEEL} d="M2 8h10v54H2z" />
      <path fill={CON} d="M8 10h56v9H8z" />
      <path fill={BRICK} d="M14 10h9l-5 9H9zM33 10h9l-5 9h-9zM52 10h9l-5 9h-9z" />
      <path fill={LAMP} d="M4 12h5v5H4z" />
      <path fill={DEEP} d="M25 26h26l5 13 4 3v15H16V42l4-3z" />
      <path fill={INK} d="M28 29h20l4 10H24zM19 57h8v5h-8zM49 57h8v5h-8z" />
      <path fill={LAMP} d="M19 44h8v6h-8zM49 44h8v6h-8z" />
      <path fill={CON} d="M31 46h14v5H31z" />
    </>
  ),
  elevator: (
    <>
      <path fill={STEEL} d="M4 2h4v60H4zM56 2h4v60h-4zM4 2h56v5H4z" />
      <path fill={PETROL} d="M24 7h3v13h-3zM37 7h3v13h-3z" />
      <path fill={PETROL} d="M12 18h40v38H12z" />
      <path fill={LAMP} d="M16 24h15v28H16zM33 24h15v28H33z" />
      <path fill={INK} d="M23.5 31l5 6h-3v8h-4v-8h-3zM40.5 45l-5-6h3v-8h4v8h3z" />
      <path fill={BRICK} d="M8 30h4v10H8zM52 30h4v10h-4z" />
    </>
  ),
  gas: (
    <>
      <path fill={BLUE} d="M32 1l9 12 4-4 9 20-5 14H15l-5-14 8-14 5 5z" />
      <path fill={DEEP} d="M32 1l9 12 4-4 9 20-5 14H32z" />
      <path fill={LAMP} d="M32 20l9 13-4 10H27l-4-10z" />
      <path fill={STEEL} d="M12 43h40v6H12z" />
      <path fill={PETROL} d="M2 49h60v6H2zM6 55h8v7H6zM50 55h8v7h-8z" />
    </>
  ),
  parcel: (
    <>
      <path fill="#d08c4a" d="M4 18h56v42H4z" />
      <path fill="#b06f33" d="M4 18L12 5h40l8 13z" />
      <path fill="#a4632a" d="M54 18h6v42h-6z" />
      <path fill={LAMP} d="M27 5h10l1 13v13H26V18z" />
      <path fill={PAPER} d="M10 38h24v16H10z" />
      <path fill={INK} d="M13 41h3v10h-3zM18 41h2v10h-2zM22 41h4v10h-4zM28 41h3v10h-3z" />
      <path fill={BRICK} d="M42 44l5-6 5 6h-3v9h-4v-9z" />
    </>
  ),
  security: (
    <>
      <path fill={STEEL} d="M2 32h8v28H2zM10 42h14v7H10zM24 34h7v15h-7z" />
      <path fill={CON2} d="M12 8l40 10-5 21-40-10z" />
      <path fill={PETROL} d="M10 5l47 11.5-1.5 6L8.5 11z" />
      <path fill={INK} d="M48 19l12 3-4 17-12-3z" />
      <path fill={BLUE} d="M50.5 25l6 1.5-1.7 7-6-1.5z" />
      <path fill={BRICK} d="M16 19l6 1.5-1.3 5.5-6-1.5z" />
    </>
  ),
  tax: (
    <>
      <path fill={STEEL} d="M8 2h36l12 12v48H8z" />
      <path fill={PAPER} d="M12 6h30v10h10v42H12z" />
      <path fill={CON2} d="M42 4l12 12H42z" />
      <path fill={PETROL} d="M16 11h20v5H16z" />
      <path fill={BRICK} d="M18 24h11v11H18zM35 41h11v11H35zM41 24h6L23 52h-6z" />
      <path fill={PAPER} d="M22 28h3v3h-3zM39 45h3v3h-3z" />
    </>
  ),
  fee: (
    <>
      <path fill={STEEL} d="M6 2h38v56l-5-4-4.7 4-4.7-4-4.7 4-4.7-4-4.7 4-4.5-4-5 4z" />
      <path fill={PAPER} d="M10 6h30v43H10z" />
      <path fill={PETROL} d="M14 11h22v5H14zM14 21h14v4H14zM14 29h14v4H14z" />
      <path fill={BRICK} d="M31 21h5v4h-5zM31 29h5v4h-5z" />
      <circle cx="46" cy="46" r="16" fill={AMBER} />
      <circle cx="46" cy="46" r="12" fill={LAMP} />
      <path fill={AMBER} d="M41 41h10v10H41z" />
    </>
  ),
};
