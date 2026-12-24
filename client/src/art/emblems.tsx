// Regions of Georgia: one plain geographic motif per square, full background.
import type { JSX } from 'react';

const LAMP = '#ffc23d';
const PAPER = '#f4f6f2';
const INK = '#0f252e';
const BRICK = '#ee5a3c';

const pine = (x: number, y: number, s: number) =>
  `M${x} ${y}l${6 * s} ${10 * s}h${-3 * s}l${5 * s} ${9 * s}h${-3 * s}l${5 * s} ${10 * s}h${-20 * s}l${5 * s} ${-10 * s}h${-3 * s}l${5 * s} ${-9 * s}h${-3 * s}z`;

export const EMBLEMS: Record<string, JSX.Element> = {
  'r-adjara': (
    <>
      <path fill="#4fc0c4" d="M0 0h64v64H0z" />
      <circle cx="14" cy="15" r="8" fill={LAMP} />
      <path fill="#2b8f9b" d="M4 34h13v20H4zM17 40h9v14h-9z" />
      <path fill={PAPER} d="M34 16h20v34H34zM38 9h12v7H38zM42 1h4v8h-4z" />
      <path fill="#b5cdcb" d="M46 9h4v7h4v34h-8z" />
      <path fill="#17586b" d="M37 20h5v5h-5zM37 28h5v5h-5zM37 36h5v5h-5zM46 28h5v5h-5z" />
      <path fill="#d98a10" d="M46 20h5v5h-5zM46 36h5v5h-5z" />
      <path fill="#e9c67d" d="M0 48h64v5H0z" />
      <path fill="#176a86" d="M0 53h64v11H0z" />
      <path fill="#176a86" d="M0 60V46l6-7h12l6 6v5h-5l-4-3h-4l-2 5 4 5h51v7H0z" />
      <path fill={PAPER} d="M0 46l6-7h12l6 6v5h-5v-3l-3-3H8l-8 8z" />
      <path fill="#7cc4dc" d="M30 56h14v3H30zM48 60h12v2H48zM16 60h10v2H16z" />
    </>
  ),
  'r-imereti': (
    <>
      <path fill="#a9d6c4" d="M0 0h64v64H0z" />
      <path fill="#3f8f63" d="M0 20l14-8 16 6 14-9 20 9v18H0z" />
      <path fill="#2a6e4b" d="M0 30h12l8 34H0zM64 30H52l-8 34h20z" />
      <path fill="#2f8fb3" d="M12 36h40l8 28H4z" />
      <path fill="#7cc4dc" d="M22 50h16v3H22zM32 57h18v3H32zM14 58h10v3H14z" />
      <path fill={PAPER} d="M0 30h64v26h-4V46l-4-5h-6l-4 5v10h-6V46l-4-5h-8l-4 5v10h-6V46l-4-5H8l-4 5v10H0z" />
      <path fill={LAMP} d="M20 11h4v4h-4zM40 11h4v4h-4z" />
      <path fill="#c3cfc9" d="M0 35h64v2H0z" />
      <path fill={PAPER} d="M0 24h64v2H0zM2 26h2v4H2zM10 26h2v4h-2zM18 26h2v4h-2zM26 26h2v4h-2zM34 26h2v4h-2zM42 26h2v4h-2zM50 26h2v4h-2zM58 26h2v4h-2zM21 14h2v10h-2zM41 14h2v10h-2z" />
    </>
  ),
  'r-kakheti': (
    <>
      <path fill="#ffdf94" d="M0 0h64v64H0z" />
      <path fill="#e98f4a" d="M0 25h64v8H0z" />
      <path fill="#c9a13b" d="M0 32h64v32H0z" />
      <path fill="#a8812a" d="M0 44l26-12h-8L0 38zM64 44L38 32h8l18 6zM0 64v-6l24-22-8 28zM64 64v-6L40 36l8 28z" />
      <path fill="#48626c" d="M30 32h4l14 32H16z" />
      <path fill={PAPER} d="M31.5 36h1l.4 5h-1.8zM31 44h2l.6 7h-3.2zM30 54h4l.8 10h-5.6z" />
      <path fill="#1f5a43" d="M9 2l7 22v28H2V24zM22 16l3.5 11v13h-7V27zM55 2l7 22v28H48V24zM42 16l3.5 11v13h-7V27z" />
      <path fill="#143f30" d="M9 2l7 22v28H9zM22 16l3.5 11v13H22zM55 2l7 22v28h-7zM42 16l3.5 11v13H42z" />
    </>
  ),
  'r-svaneti': (
    <>
      <path fill="#2c6a86" d="M0 0h64v64H0z" />
      <path fill="#7fa7b2" d="M0 40L18 14l12 16 14-22 20 28v28H0z" />
      <path fill={PAPER} d="M18 14l7 9.5-5 4-4-4-5 4zM44 8l9 12.5-5 5-5-5-6 4z" />
      <path fill="#2f6b52" d="M0 50l20-6h24l20 6v14H0z" />
      <path fill="#d8cdb6" d="M22 16h20l2 42H20zM18 6h5v4h4V6h4v4h3V6h4v4h4V6h4v11H18z" />
      <path fill="#a8977a" d="M35 16h7l2 42h-8zM18 14h28v3H18z" />
      <path fill={INK} d="M27 22h4v7h-4zM26 47h7v11h-7z" />
      <path fill={LAMP} d="M27 34h4v7h-4z" />
    </>
  ),
  'r-samegrelo': (
    <>
      <path fill="#cfe3dd" d="M0 0h64v64H0z" />
      <path fill="#1d6f86" d="M0 52h64v12H0z" />
      <path fill="#a02f19" d="M37 2h4L4 19H0zM39 2h4l19 14h-5z" />
      <path fill="#d7452a" d="M0 16h64v6H0zM36 2h6v52h-6zM55 16h6v38h-6zM36 34h25v5H36z" />
      <path fill="#a02f19" d="M40 5h2v49h-2zM59 22h2v32h-2z" />
      <path fill={INK} d="M10 20h12v4H10zM12 24h2v7h-2zM18 24h2v7h-2z" />
      <path fill={LAMP} d="M8 31h16v8H8z" />
      <path fill="#2fb583" d="M3 44h12v7H3z" />
      <path fill="#3f9fd0" d="M16 44h12v7H16z" />
      <path fill={INK} d="M0 51h32l-4 9H0z" />
      <path fill="#6d909b" d="M34 54h30v10H34z" />
    </>
  ),
  'r-guria': (
    <>
      <path fill="#7cc4c8" d="M0 0h64v64H0z" />
      <path fill="#2b8f9b" d="M0 9h64v10H0z" />
      <path fill={PAPER} d="M0 17l12-2 14 3 16-3 22 3v4H0z" />
      <path fill="#33424a" d="M0 21h64v43H0z" />
      <path fill="#55666d" d="M0 21h64v4H0zM4 32h4v4H4zM7 47h4v4H7zM55 31h4v4h-4zM52 48h4v4h-4zM5 57h3v3H5zM58 57h3v3h-3z" />
      <path fill={BRICK} d="M14 58V30L24 20h16l10 10v28H38V34l-3-3h-6l-3 3v24z" />
      <path fill="#b83a21" d="M40 20l10 10v28h-6V32z" />
      <path fill={PAPER} d="M14 47h12v11H14zM38 47h12v11H38z" />
      <path fill={LAMP} d="M16 60h3v3h-3zM21 60h3v4h-3zM40 60h3v4h-3zM45 60h3v3h-3zM28 54h3v3h-3zM33 57h3v3h-3z" />
    </>
  ),
  'r-racha': (
    <>
      <path fill="#bfe0e2" d="M0 0h64v64H0z" />
      <path fill="#6da3a0" d="M0 26l16-14 14 11L46 8l18 16v16H0z" />
      <path fill="#2f7d5b" d="M0 30l20 4 22-5 22 3v12H0z" />
      <path fill="#2f8fb3" d="M0 40h64v24H0z" />
      <path fill="#7cc4dc" d="M22 45h24v3H22zM30 52h28v3H30zM16 58h20v3H16z" />
      <path fill="#1c5a42" d={`${pine(12, 14, 1.2)}${pine(52, 20, 1)}`} />
      <path fill="#123d2d" d={`${pine(29, 24, 0.6)}M10 49h4v8h-4zM50.5 49h3v6h-3zM0 56h26l6 8H0zM64 54H44l-4 10h24z`} />
    </>
  ),
  'r-shida-kartli': (
    <>
      <path fill="#f3b35c" d="M0 0h64v64H0z" />
      <path fill="#ffdf94" d="M0 0h64v12H0z" />
      <path fill="#8a9a4a" d="M0 52l16-16h34l14 16v12H0z" />
      <path fill="#6b7b36" d="M50 36l14 16v12H40l4-28z" />
      <path fill="#a06a3a" d="M8 18h4v3h3v-3h4v3h3v-3h4v10h14V16h4v3h3v-3h4v3h3v-3h4v22l-4 6H12l-4-6z" />
      <path fill="#7d4d26" d="M40 16h4v3h3v-3h4v3h3v-3h4v22l-4 6H40zM26 28h14v3H26z" />
      <path fill={INK} d="M30 35h7v9h-7zM15 26h4v6h-4zM47 25h4v6h-4z" />
      <path fill="#c9a13b" d="M31 44h6l8 20H27z" />
    </>
  ),
  'r-kvemo-kartli': (
    <>
      <path fill="#e07a4e" d="M0 0h64v64H0z" />
      <path fill="#f3b35c" d="M0 34h64v30H0z" />
      <path fill="#f6d9c4" d="M15 11V5h12V1h22v6h15v7H44v-3zM36 16h12v-3h16v7H36z" />
      <path fill="#3d4f58" d="M8 12h9l2 40H6zM27 18h9l2 34H25zM46 24h9l2 28H44z" />
      <path fill={PAPER} d="M7.5 18h10l.3 6H7.2zM26.5 24h10l.3 6H26.2zM45.5 30h10l.3 6H45.2z" />
      <path fill="#0f252e" d="M0 46l12-7v7l12-7v7l12-7v7l12-7v7h16v18H0z" />
      <path fill={LAMP} d="M5 51h7v6H5zM29 51h7v6h-7zM53 51h7v6h-7z" />
      <path fill="#3a6d7d" d="M17 51h7v6h-7zM41 51h7v6h-7z" />
    </>
  ),
  'r-samtskhe': (
    <>
      <path fill="#5aa7c9" d="M0 0h64v64H0z" />
      <path fill="#8cc6dc" d="M0 34l22-16 16 14 14-8 12 8v32H0z" />
      <path fill={PAPER} d="M0 62L64 34v30H0z" />
      <path fill="#cfdde0" d="M22 64l42-16v16z" />
      <path fill="#1c5a42" d={`${pine(8, 38, 0.6)}${pine(56, 25, 0.5)}`} />
      <path fill={INK} d="M0 15L64 1v3L0 18zM27 12h3v14h-3z" />
      <path fill="#d7452a" d="M14 24h30v24H14z" />
      <path fill="#a02f19" d="M14 42h30v6H14z" />
      <path fill={LAMP} d="M18 28h10v10H18zM31 28h9v10h-9z" />
    </>
  ),
  'r-mtskheta': (
    <>
      <path fill="#f6c98a" d="M0 0h64v64H0z" />
      <path fill="#7f9fa3" d="M22 38L48 10l16 16v18H22z" />
      <path fill={PAPER} d="M48 10l8 8-5 4-4-4-6 0z" />
      <path fill="#3f7f5f" d="M0 34h32l12 8h20v22H0z" />
      <path fill="#2c6248" d="M32 34l12 8h20v22H50z" />
      <path fill="#0f3f3a" d="M3 34V23l5-4h4v-7l5-8 5 8v7h4l5 4v11z" />
      <path fill={LAMP} d="M15.5 12h3v5h-3zM15 26h4v8h-4z" />
      <path fill="#e4e9e5" d="M15 34h4l18 5v5l-19 4 34 8v8H28l12-4-32-9v-5l20-5z" />
    </>
  ),
  'r-abkhazia': (
    <>
      <path fill="#ffb27a" d="M0 0h64v64H0z" />
      <circle cx="46" cy="34" r="11" fill="#fff0b8" />
      <path fill="#1d7f94" d="M0 36h64v28H0z" />
      <path fill="#7cc4c8" d="M36 41h22v3H36zM42 47h14v3H42z" />
      <path fill="#e9c67d" d="M0 64V53l20-3 24 6 20 8z" />
      <path fill="#6d4326" d="M22 20h6l-2 36h-8z" />
      <path fill="#1c6b4a" d="M25 21L8 14 0 24l3 8 6-8zM25 21l-8-15L6 3 14 9l4 8zM25 21l5-16 13-3-6 8-4 9zM25 21l18-5 10 11-2 7-8-9zM25 21l10 7 2 14-6-4-5-10zM25 21l-9 6-4 13 7-3 5-9z" />
    </>
  ),
  'r-tbilisi': (
    <>
      <path fill="#173d4a" d="M0 0h64v64H0z" />
      <path fill="#22505f" d="M0 40l20-10h26l18 12v22H0z" />
      <path fill="#e4e9e5" d="M31 1h3l1 14h-5zM26 15h13v4H26zM30 19h5l2 21h-9zM22 23h21v5H22z" />
      <path fill="#e4e9e5" d="M29 38h7l10 14h-6l-7.5-10-7.5 10h-6z" />
      <path fill="#ee5a3c" d="M31 1h3l.4 6h-3.8z" />
      <path fill={LAMP} d="M24 24h3v3h-3zM29 24h3v3h-3zM34 24h3v3h-3zM39 24h2v3h-2zM31 30h3v3h-3z" />
      <path fill="#0b1e27" d="M0 50h12v-4h12v6h16v-5h12v4h12v13H0z" />
      <path fill={LAMP} d="M4 54h4v4H4zM16 50h4v4h-4zM28 56h4v4h-4zM44 51h4v4h-4zM56 55h4v4h-4z" />
      <path fill="#3a6d7d" d="M16 57h4v4h-4zM35 56h4v4h-4zM44 58h4v4h-4z" />
    </>
  ),
};
