export class Cell {
  public row: number;
  public col: number;
  public links: Set<Cell>;
  public north?: Cell;
  public south?: Cell;
  public east?: Cell;
  public west?: Cell;

  constructor(row: number, col: number) {
    this.row = row;
    this.col = col;
    this.links = new Set();
  }

  public link(cell: Cell, bidi = true): void {
    this.links.add(cell);
    if (bidi) {
      cell.link(this, false);
    }
  }

  public unlink(cell: Cell, bidi = true): void {
    this.links.delete(cell);
    if (bidi) {
      cell.unlink(this, false);
    }
  }

  public isLinked(cell: Cell | undefined | null): boolean {
    return !!cell && this.links.has(cell);
  }

  public neighbors(): Cell[] {
    const list: Cell[] = [];
    if (this.north) list.push(this.north);
    if (this.south) list.push(this.south);
    if (this.east) list.push(this.east);
    if (this.west) list.push(this.west);
    return list;
  }
}

export class Distances {
  public root: Cell;
  public cells: Map<Cell, number>;

  constructor(root: Cell) {
    this.root = root;
    this.cells = new Map();
    this.cells.set(root, 0);
  }

  public get(cell: Cell): number | undefined {
    return this.cells.get(cell);
  }

  public set(cell: Cell, distance: number): void {
    this.cells.set(cell, distance);
  }

  public pathTo(goal: Cell): Cell[] {
    let current = goal;
    const breadcrumbs: Cell[] = [current];

    while (current !== this.root) {
      let found = false;
      for (const neighbor of current.links) {
        if (this.get(neighbor)! < this.get(current)!) {
          breadcrumbs.unshift(neighbor);
          current = neighbor;
          found = true;
          break;
        }
      }
      if (!found) break; // Should not happen in a connected maze
    }
    return breadcrumbs;
  }
}

export type Grid = (Cell | null)[][];
export type Mask = boolean[][];

export enum AppTab {
  IMAGE = 'From Image',
  TEXT = 'From Text',
  IDEAS = 'Get Ideas (AI)'
}

export enum Algorithm {
  GROWING_TREE = 'Growing Tree',
  RECURSIVE_BACKTRACKER = 'Recursive Backtracker',
  BINARY_TREE = 'Binary Tree',
  ALDOUS_BRODER = 'Aldous-Broder',
  WILSON = "Wilson's",
  HUNT_AND_KILL = 'Hunt-and-Kill',
}

export enum EntryExitPreset {
  NONE = 'None',
  TOP_BOTTOM = 'Top to Bottom',
  LEFT_RIGHT = 'Left to Right',
  TOP_LEFT_BOTTOM_RIGHT = 'Corners',
  RANDOM_EDGE = 'Random Edge',
}

export enum ExportFormat {
    PNG = 'png',
    SVG = 'svg',
    PNG_BUNDLE = 'png_bundle',
    SVG_BUNDLE = 'svg_bundle',
    SUPER_BUNDLE = 'super_bundle'
}

export interface ThemeColors {
  background: string;
  walls: string;
  solution: string;
  startMarker: string;
  endMarker: string;
}

export type ThemeName = 'Dark' | 'Light' | 'Blueprint' | 'Synthwave' | 'Forest' | 'Custom';

export type FontDefinition = { name: string, family: string };

export enum MarkerType {
    CIRCLE = 'circle',
    ARROW = 'arrow'
}

export enum ArrowPosition {
    TOP = 'top',
    BOTTOM = 'bottom',
    LEFT = 'left',
    RIGHT = 'right'
}

export interface IndividualMarkerOptions {
    type: MarkerType;
    size: number;
    padding: number;
    position: ArrowPosition;
}

export interface MarkerOptions {
    start: IndividualMarkerOptions;
    end: IndividualMarkerOptions;
}