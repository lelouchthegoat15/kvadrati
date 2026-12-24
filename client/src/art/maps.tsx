// Covers of the built-in boards.
import type { JSX } from 'react';

const NIGHT = '#102d38';
const LAMP = '#ffc23d';
const PAPER = '#f4f6f2';

/** Squares on a grid from rows of text: every `on` character becomes a square. */
const pixels = (rows: string[], on: string, x: number, y: number, step: number, size: number) =>
  rows.flatMap((row, j) => [...row].map((c, i) => (c === on ? `M${x + i * step} ${y + j * step}h${size}v${size}h${-size}z` : ''))).join('');

const WORLD = [
  '.####..##.........',
  '######.#..#.######',
  '.#####...##o######',
  '..###....#########',
  '..#o....###.#####.',
  '...##...####.##o..',
  '....###..###..#...',
  '....#o#..##....##.',
  '....##...#o....###',
  '....#...........#.',
];
const RING = (n: number) => Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]).filter(([x, y]) => x === 0 || y === 0 || x === n - 1 || y === n - 1);
const RING_COLORS = ['#ee5a3c', '#ffc23d', '#3fd29b', '#4cb8e0'];

export const MAP_COVERS: Record<string, JSX.Element> = {
  'm-world': (
    <>
      <path fill={NIGHT} d="M0 0h64v64H0z" />
      <path fill="#173d4a" d="M0 12h64v40H0z" />
      <path fill="#5fb3a8" d={pixels(WORLD, '#', 2, 15, 3.4, 2.8)} />
      <path fill={LAMP} d={pixels(WORLD, 'o', 2, 15, 3.4, 2.8)} />
    </>
  ),
  'm-georgia': (
    <>
      <path fill="#1d6f86" d="M0 0h64v64H0z" />
      <path fill="#2f8f77" d="M0 15 L4 19.1 L6.1 20.7 L7.1 22.6 L9.6 23 L11.7 23.9 L13.8 26 L16.6 28.1 L17.4 31.1 L18.2 34 L19.2 36.5 L18 39.3 L17.4 40.7 L12.7 44.5 L0 47.5 L0 64 L64 64 L64 0 L0 0z" />
      <path fill="#0f4d64" transform="translate(0 3.5)" d="M4 19.1 L6.1 20.7 L7.1 22.6 L9.6 23 L11.7 23.9 L13.8 26 L16.6 28.1 L17.4 31.1 L18.2 34 L19.2 36.5 L18 39.3 L17.4 40.7 L26.3 40.1 L29.9 43 L34.4 45.7 L40.4 44.5 L46 43.9 L48.1 42.1 L54.3 45.3 L58.9 46 L60 44.7 L55.9 38.5 L58 37 L52.8 34.4 L51.7 31.4 L50.2 29.7 L45.7 27 L42.4 27.3 L37.3 29.1 L35.8 27 L31.2 24.5 L24.4 21.6 L17.8 21.5 L12.1 19.7 L5 17.8z" />
      <path fill={LAMP} d="M4 19.1 L6.1 20.7 L7.1 22.6 L9.6 23 L11.7 23.9 L13.8 26 L16.6 28.1 L17.4 31.1 L18.2 34 L19.2 36.5 L18 39.3 L17.4 40.7 L26.3 40.1 L29.9 43 L34.4 45.7 L40.4 44.5 L46 43.9 L48.1 42.1 L54.3 45.3 L58.9 46 L60 44.7 L55.9 38.5 L58 37 L52.8 34.4 L51.7 31.4 L50.2 29.7 L45.7 27 L42.4 27.3 L37.3 29.1 L35.8 27 L31.2 24.5 L24.4 21.6 L17.8 21.5 L12.1 19.7 L5 17.8z" />
      <path fill="#a86a00" d="M17.4 38.1h2.4v2.4h-2.4zM12 22.6h2.4v2.4h-2.4zM25.8 31.4h2.4v2.4h-2.4zM49 35.1h2.4v2.4h-2.4zM18.8 28.4h2.4v2.4h-2.4zM26.1 22.6h2.4v2.4h-2.4zM36.7 34.2h2.4v2.4h-2.4zM28.3 38.3h2.4v2.4h-2.4z" />
      <path fill="#ee5a3c" d="M42.3 36.4h4.4v4.4h-4.4z" />
    </>
  ),
  'm-tbilisi': (
    <>
      <path fill={NIGHT} d="M0 0h64v64H0z" />
      <path fill="#2a5a68" d="M3 3h10v9H3zM3 15h10v9H3zM3 27h12v9H3zM3 39h16v9H3zM3 51h22v10H3zM16 3h6v9h-6zM42 3h8v9h-8zM53 3h8v9h-8zM44 15h7v9h-7zM54 15h7v9h-7zM48 27h13v9H48zM53 39h8v9h-8zM58 51h3v10h-3z" />
      <path fill="#3f9fd0" d="M25 0h13l2 20 12 22 5 22H41l-4-17-12-20z" />
      <path fill={PAPER} d="M17 19h34v4H17zM30 42h27v4H27z" />
      <path fill={LAMP} d="M16 3h6v9h-6zM3 27h12v9H3zM44 15h7v3h-7zM53 39h8v9h-8z" />
      <path fill="#ee5a3c" d="M7 41h5v5H7z" />
    </>
  ),
  'm-grand': (
    <>
      <path fill={NIGHT} d="M0 0h64v64H0z" />
      {RING_COLORS.map((color, k) => (
        <path key={color} fill={color} d={RING(10).filter((_, i) => (i >> 1) % 4 === k).map(([x, y]) => `M${2.4 + x * 6} ${2.4 + y * 6}h5.2v5.2h-5.2z`).join('')} />
      ))}
      <path fill="#22505f" d="M14 14h36v36H14z" />
      <path fill={PAPER} d="M18 26h8v24h-8zM28 18h9v32h-9zM39 30h7v20h-7z" />
      <path fill={LAMP} d="M20 29h4v4h-4zM30 28h5v4h-5zM41 34h3v4h-3zM30 40h5v4h-5z" />
      <path fill="#2f6b7d" d="M20 38h4v4h-4zM30 22h5v3h-5zM30 34h5v4h-5zM41 41h3v4h-3z" />
    </>
  ),
  'm-blitz': (
    <>
      <path fill="#ee5a3c" d="M0 0h64v64H0z" />
      <path fill="#c9402a" d="M0 64L64 0v64z" />
      <path fill={NIGHT} d="M26 4h12v5H26zM30 9h4v5h-4zM49 9l6 6-4 4-6-6zM12 14h40v44H12z" />
      <path fill={PAPER} d="M17 19h30v34H17z" />
      <path fill={LAMP} d="M32 19h15v17H32z" />
      <path fill={NIGHT} d="M30 22h4v14h10v4H30zM20 34h4v4h-4zM30 47h4v4h-4z" />
      <path fill={PAPER} d="M0 24h8v4H0zM0 34h6v4H0zM0 44h8v4H0z" />
    </>
  ),
  'm-custom': (
    <>
      <path fill="#22505f" d="M0 0h64v64H0z" />
      <path fill="#3a6d7d" d="M10 0h1v64h-1zM26 0h1v64h-1zM42 0h1v64h-1zM58 0h1v64h-1zM0 10h64v1H0zM0 26h64v1H0zM0 42h64v1H0zM0 58h64v1H0z" />
      <path fill="#ee5a3c" d="M11 11h15v15H11z" />
      <path fill="#3fd29b" d="M27 11h15v15H27z" />
      <path fill={LAMP} d="M11 27h15v15H11z" />
      <path fill={PAPER} d="M27 43h5v2h-5zM37 43h5v2h-5zM27 56h5v2h-5zM37 56h5v2h-5zM27 45h2v3h-2zM27 53h2v3h-2zM40 45h2v3h-2zM40 53h2v3h-2z" />
      <path fill={NIGHT} d="M30 30l28 11-12 4 9 11-5 4-9-11-7 9z" />
      <path fill={PAPER} d="M33.5 33.5l15.5 7-7 2.5 9 11.5-1.5 1-9-11.5-4 6z" />
    </>
  ),
};
