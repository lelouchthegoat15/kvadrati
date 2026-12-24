// Typical Tbilisi building types as square facade patterns. Each has its own rhythm and colour.
import type { JSX } from 'react';

const LAMP = '#ffc23d';
const GLASS = '#173d4a';
const PAPER = '#f4f6f2';

/** A grid of equal windows; `lit` lists the cells (row by row) where somebody is at home. */
function Windows({ x, y, dx, dy, cols, rows, w, h, lit, dark = GLASS, light = LAMP }: {
  x: number; y: number; dx: number; dy: number; cols: number; rows: number; w: number; h: number; lit: number[]; dark?: string; light?: string;
}) {
  const cells = Array.from({ length: cols * rows }, (_, i) => `M${x + (i % cols) * dx} ${y + Math.floor(i / cols) * dy}h${w}v${h}h${-w}z`);
  return (
    <>
      <path fill={dark} d={cells.filter((_, i) => !lit.includes(i)).join('')} />
      <path fill={light} d={cells.filter((_, i) => lit.includes(i)).join('')} />
    </>
  );
}

/** The same small shape repeated on a grid. */
const repeat = (x: number, y: number, dx: number, dy: number, cols: number, rows: number, shape: string) =>
  Array.from({ length: cols * rows }, (_, i) => `M${x + (i % cols) * dx} ${y + Math.floor(i / cols) * dy}${shape}`).join('');

export const FACADES: Record<string, JSX.Element> = {
  'f-khrush': (
    <>
      <path fill="#d9cfb8" d="M0 0h64v64H0z" />
      <path fill="#8d8268" d="M0 0h64v4H0zM0 60h64v4H0z" />
      <path fill="#bfb398" d="M31 4h2v56h-2z" />
      <Windows x={4} y={7} dx={16} dy={11} cols={4} rows={5} w={8} h={7} lit={[1, 6, 8, 15, 17]} />
      <path fill="#5f9aa3" d={repeat(18, 11, 16, 11, 1, 5, 'h12v4h-12z') + repeat(50, 11, 16, 11, 1, 5, 'h12v4h-12z')} />
      <path fill="#d7603f" d="M18 33h12v4H18zM50 22h12v4H50z" />
    </>
  ),
  'f-czech': (
    <>
      <path fill="#a8c6d2" d="M0 0h64v64H0z" />
      <Windows x={-1} y={3} dx={33} dy={12} cols={2} rows={5} w={31} h={6} lit={[]} dark="#1d4552" />
      <Windows x={3} y={3} dx={33} dy={12} cols={2} rows={5} w={7} h={6} lit={[1, 4, 7]} dark="#2f6b7d" />
      <Windows x={20} y={3} dx={33} dy={12} cols={2} rows={5} w={7} h={6} lit={[0, 4, 9]} dark="#2f6b7d" />
      <path fill={PAPER} d={repeat(-1, 8, 33, 12, 2, 5, 'h31v5h-31z')} />
      <path fill="#6f98a8" d="M30 0h2v64h-2zM63 0h1v64h-1z" />
      <path fill="#3f86a3" d="M-1 32h31v5H-1zM32 56h31v5H32z" />
    </>
  ),
  'f-lvov': (
    <>
      <path fill="#e8dcc6" d="M0 0h64v64H0z" />
      <path fill="#c4603c" d="M22 0h20v64H22z" />
      <path fill="#9d4526" d="M39 0h3v64h-3z" />
      <Windows x={3} y={3} dx={42} dy={8} cols={2} rows={8} w={6} h={5} lit={[2, 7, 11]} />
      <Windows x={12} y={3} dx={42} dy={8} cols={2} rows={8} w={6} h={5} lit={[3, 8, 14]} />
      <Windows x={27} y={-1} dx={10} dy={8} cols={1} rows={9} w={9} h={4} lit={[1, 2, 5, 6]} />
    </>
  ),
  'f-moscow': (
    <>
      <path fill="#e3b04f" d="M0 0h64v64H0z" />
      <path fill="#f3dfae" d={repeat(0, 0, 32, 21.4, 2, 3, 'h16v10.7h-16z') + repeat(16, 10.7, 32, 21.4, 2, 3, 'h16v10.7h-16z')} />
      <Windows x={4} y={2.7} dx={16} dy={10.7} cols={4} rows={6} w={8} h={5.4} lit={[0, 6, 9, 15, 20]} />
      <path fill="#a8741c" d={repeat(0, 9.9, 0, 10.7, 1, 6, 'h64v.8h-64z')} />
    </>
  ),
  'f-tukhareli': (
    <>
      <path fill="#2f8f77" d="M0 0h64v64H0z" />
      <path fill="#1f6b58" d="M14 0h4v64h-4zM30 0h4v64h-4zM46 0h4v64h-4z" />
      <Windows x={3} y={2} dx={16} dy={8} cols={4} rows={8} w={9} h={5} lit={[2, 5, 11, 16, 23, 26, 28]} />
      <path fill="#d7efe2" d={repeat(1, 5, 32, 16, 2, 4, 'h13l-3 4h-7z') + repeat(17, 13, 32, 16, 2, 4, 'h13l-3 4h-7z')} />
    </>
  ),
  'f-kavlashvili': (
    <>
      <path fill="#7d3540" d="M0 0h64v64H0z" />
      <Windows x={2} y={3} dx={10.4} dy={12.4} cols={6} rows={5} w={8} h={8} lit={[1, 8, 9, 16, 21, 24]} dark="#2c1a24" />
      <path fill="#f0d9c8" d={repeat(0, 9, 41.6, 24.8, 2, 3, 'h22.8v4.5h-22.8z') + repeat(20.8, 21.4, 41.6, 24.8, 1, 2, 'h22.8v4.5h-22.8z')} />
      <path fill="#a9505a" d="M10 0h2v64h-2zM51.6 0h2v64h-2z" />
    </>
  ),
  'f-yard': (
    <>
      <path fill="#e9c98f" d="M0 0h64v64H0z" />
      <path fill="#5a3420" d="M0 7h64v20H0zM0 33h64v17H0z" />
      <path fill={LAMP} d="M20 13h8v14h-8zM52 38h7v12h-7z" />
      <path fill="#2c6e73" d="M4 13h8v14H4zM36 13h8v14h-8zM4 38h8v12H4zM36 38h8v12h-8z" />
      <path fill="#9a5d33" d="M0 0h64v7H0zM0 27h64v6H0zM0 50h64v4H0z" />
      <path fill="#c4814c" d={repeat(0, 7, 16, 0, 4, 1, 'h3l5 4h3l5-4v3l-4 4h-9l-3-3z') + repeat(-1.5, 7, 16, 0, 5, 1, 'h3v43h-3z')} />
      <path fill="#e2a86b" d={repeat(0, 19, 0, 23, 1, 2, 'h64v2h-64z') + repeat(3, 21, 4, 23, 16, 2, 'h1.5v6h-1.5z')} />
      <path fill="#7c9a86" d="M0 54h64v10H0z" />
      <path fill={PAPER} d="M20 35h7v9h-7z" />
      <path fill="#ee5a3c" d="M28 35h5v7h-5z" />
    </>
  ),
  'f-glass': (
    <>
      <path fill="#1f7ea1" d="M0 0h64v64H0z" />
      <path fill="#63bdd8" d="M0 44L44 0h20L0 64z" />
      <path fill="#a7dfec" d="M0 26L26 0h8L0 34z" />
      <path fill="#145a78" d="M64 28v36H28z" />
      <path fill={LAMP} d="M33 41h14v7H33zM49 17h15v7H49zM17 57h14v7H17z" />
      <path fill="#0d3f57" d={repeat(15, 0, 16, 0, 3, 1, 'h2v64h-2z') + repeat(0, 7.5, 0, 8, 1, 7, 'h64v1h-64z')} />
    </>
  ),
  'f-brick': (
    <>
      <path fill="#b84a30" d="M0 0h64v64H0z" />
      <path fill="#933721" d={repeat(0, 0, 16, 8, 4, 8, 'h7v3h-7z') + repeat(8, 4, 16, 8, 4, 8, 'h7v3h-7z')} />
      <path fill="#f0d9c8" d={repeat(6, 5, 30, 30, 2, 2, 'l3-3h16l3 3v20h-22z')} />
      <Windows x={9} y={7} dx={30} dy={30} cols={2} rows={2} w={16} h={15} lit={[1]} />
      <path fill="#f0d9c8" d={repeat(16, 7, 30, 30, 2, 2, 'h2v15h-2z') + repeat(9, 12, 30, 30, 2, 2, 'h16v2h-16z')} />
    </>
  ),
  'f-villa': (
    <>
      <path fill="#7cc4c8" d="M0 0h64v64H0z" />
      <path fill="#1c5a42" d="M0 30h10v26H0zM54 22h10v34H54z" />
      <path fill={PAPER} d="M8 26h48v30H8z" />
      <path fill="#cdd6d2" d="M8 26h48v4H8zM36 30h20v26H36z" />
      <path fill="#c4502f" d="M2 27L20 8h24l18 19z" />
      <path fill="#96371c" d="M44 8l18 19H40zM42 3h6v9h-6z" />
      <path fill={LAMP} d="M13 34h16v12H13z" />
      <path fill={GLASS} d="M42 34h9v8h-9zM20 34h2v12h-2z" />
      <path fill="#7d4d26" d="M40 45h11v11H40z" />
      <path fill="#3f8f63" d="M0 55h64v9H0z" />
      <path fill="#e4e9e5" d="M41 55h9l4 9H37z" />
    </>
  ),
  'f-market': (
    <>
      <path fill="#22505f" d="M0 0h64v64H0z" />
      <path fill="#102d38" d="M0 0h64v5H0zM0 32h64v4H0z" />
      <path fill={LAMP} d="M2 14h28v11H2zM34 45h28v12H34z" />
      <path fill="#ffe3a1" d="M34 14h28v11H34zM2 45h28v12H2z" />
      <path fill="#d7452a" d="M4 19h5v6H4zM18 20h5v5h-5zM37 18h4v7h-4zM55 19h5v6h-5zM40 51h6v6h-6zM17 49h4v8h-4z" />
      <path fill="#2f8f77" d="M11 17h5v8h-5zM45 20h7v5h-7zM5 50h8v7H5zM50 48h5v9h-5z" />
      <path fill="#cdd6d2" d="M1 25h30v7H1zM33 25h30v7H33zM1 57h30v7H1zM33 57h30v7H33z" />
      <path fill={PAPER} d="M0 7h31v9H0zM33 7h31v9H33zM0 38h31v9H0zM33 38h31v9H33z" />
      <path fill="#ee5a3c" d={repeat(0, 7, 10.2, 0, 3, 1, 'h5v9h-5z') + repeat(33, 38, 10.4, 0, 3, 1, 'h5v9h-5z')} />
      <path fill="#3f9fd0" d={repeat(33, 7, 10.4, 0, 3, 1, 'h5v9h-5z')} />
      <path fill="#2fb583" d={repeat(0, 38, 10.2, 0, 3, 1, 'h5v9h-5z')} />
    </>
  ),
  'f-tower': (
    <>
      <path fill="#0b1e27" d="M0 0h64v64H0z" />
      <path fill="#173d4a" d="M0 34h12v30H0zM52 26h12v38H52z" />
      <path fill="#cdd6d2" d="M14 9h26v55H14z" />
      <path fill="#6d909b" d="M40 9l12 6v49H40z" />
      <path fill="#ee5a3c" d="M25 0h3v9h-3z" />
      <Windows x={17} y={13} dx={8} dy={7} cols={3} rows={8} w={5} h={4} lit={[1, 3, 8, 9, 13, 18, 20]} />
      <Windows x={43} y={18} dx={8} dy={7} cols={1} rows={7} w={6} h={4} lit={[1, 4, 5]} />
      <path fill={LAMP} d="M3 40h4v4H3zM56 34h4v4h-4zM3 54h4v4H3z" />
    </>
  ),
};
