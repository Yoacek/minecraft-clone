import { SECTION_SIZE } from "../../shared/config";
import type { Vec3 } from "../../shared/types";

export interface ColumnCoord { x: number; z: number }
export interface SectionCoord { x: number; y: number; z: number }
export interface LocalBlockCoord { x: number; y: number; z: number }

export const floorDiv = (value: number, divisor: number): number => Math.floor(value / divisor);
export const positiveMod = (value: number, divisor: number): number => ((value % divisor) + divisor) % divisor;

export function blockToSection(position: Vec3): { section: SectionCoord; local: LocalBlockCoord } {
  const x = Math.floor(position.x);
  const y = Math.floor(position.y);
  const z = Math.floor(position.z);
  return {
    section: {
      x: floorDiv(x, SECTION_SIZE),
      y: floorDiv(y, SECTION_SIZE),
      z: floorDiv(z, SECTION_SIZE),
    },
    local: {
      x: positiveMod(x, SECTION_SIZE),
      y: positiveMod(y, SECTION_SIZE),
      z: positiveMod(z, SECTION_SIZE),
    },
  };
}

export const sectionIndex = (x: number, y: number, z: number): number => y * 256 + z * 16 + x;
export const sectionKey = ({ x, y, z }: SectionCoord): string => `${x},${y},${z}`;
export const columnKey = ({ x, z }: ColumnCoord): string => `${x},${z}`;
export const sectionOrigin = ({ x, y, z }: SectionCoord): Vec3 => ({ x: x * 16, y: y * 16, z: z * 16 });

export function indexToLocal(index: number): LocalBlockCoord {
  const y = Math.floor(index / 256);
  const remainder = index - y * 256;
  return { x: remainder % 16, y, z: Math.floor(remainder / 16) };
}
