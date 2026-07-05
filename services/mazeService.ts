import { Cell, Grid, Mask, Distances, EntryExitPreset } from '../types';

class BaseGrid {
  public rows: number;
  public columns: number;
  public grid: Grid;
  private _cells: Cell[] | null = null;


  constructor(rows: number, columns: number) {
    this.rows = rows;
    this.columns = columns;
    this.grid = this.prepareGrid();
    this.configureCells();
  }

  protected prepareGrid(): Grid {
    return Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.columns }, (_, c) => new Cell(r, c))
    );
  }

  protected configureCells(): void {
    this.eachCell((cell) => {
      if (!cell) return;
      const { row, col } = cell;
      cell.north = this.getCell(row - 1, col);
      cell.south = this.getCell(row + 1, col);
      cell.west = this.getCell(row, col - 1);
      cell.east = this.getCell(row, col + 1);
    });
  }

  public getCell(row: number, column: number): Cell | null {
    if (row < 0 || row >= this.rows) return null;
    if (column < 0 || column >= (this.grid[row]?.length || 0)) return null;
    return this.grid[row][column];
  }

  public randomCell(): Cell | null {
    // This is faster than iterating all cells for grids with holes
    while (true) {
        const row = Math.floor(Math.random() * this.rows);
        const col = Math.floor(Math.random() * (this.grid[row]?.length || 0));
        const cell = this.getCell(row, col);
        if (cell) return cell;
    }
  }

  public size(): number {
    return this.cells().length;
  }
  
  public cells(): Cell[] {
    if (this._cells) return this._cells;
    
    this._cells = [];
    this.eachCell(cell => {
      if(cell) this._cells!.push(cell);
    });
    return this._cells;
  }

  public eachRow(callback: (row: (Cell | null)[]) => void): void {
    this.grid.forEach(callback);
  }

  public eachCell(callback: (cell: Cell | null) => void): void {
    this.eachRow((row) => row.forEach(callback));
  }
}

export class MaskedGrid extends BaseGrid {
  private mask: Mask;

  constructor(mask: Mask) {
    const rows = mask.length;
    const columns = mask[0]?.length || 0;
    super(rows, columns);
    this.mask = mask;

    this.grid = this._prepareGridWithMask();
    this.configureCells();
  }

  private _prepareGridWithMask(): Grid {
    return Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.columns }, (_, c) =>
        this.mask[r]?.[c] ? new Cell(r, c) : null
      )
    );
  }
}

export class RecursiveBacktracker {
  static on(grid: BaseGrid, startAt?: Cell | null): void {
    const start = startAt || grid.randomCell();
    if (!start) return;

    const stack: Cell[] = [start];

    while (stack.length > 0) {
      const current = stack[stack.length - 1];
      const neighbors = current.neighbors().filter(n => n.links.size === 0);

      if (neighbors.length === 0) {
        stack.pop();
      } else {
        const neighbor = neighbors[Math.floor(Math.random() * neighbors.length)];
        current.link(neighbor);
        stack.push(neighbor);
      }
    }
  }
}

export class GrowingTree {
  static on(grid: BaseGrid, selectionMethod: (active: Cell[]) => Cell, startAt?: Cell | null): void {
    const start = startAt || grid.randomCell();
    if (!start) return;
    
    const active: Cell[] = [start];

    while(active.length > 0) {
      const cell = selectionMethod(active);
      const availableNeighbors = cell.neighbors().filter(n => n.links.size === 0);

      if (availableNeighbors.length > 0) {
        const neighbor = availableNeighbors[Math.floor(Math.random() * availableNeighbors.length)];
        cell.link(neighbor);
        active.push(neighbor);
      } else {
        const index = active.indexOf(cell);
        if (index > -1) {
          active.splice(index, 1);
        }
      }
    }
  }
}

export class BinaryTree {
  static on(grid: BaseGrid): void {
    grid.eachCell(cell => {
        if (!cell) return;
        
        const neighbors: Cell[] = [];
        if (cell.north) neighbors.push(cell.north);
        if (cell.west) neighbors.push(cell.west);

        if (neighbors.length > 0) {
            const index = Math.floor(Math.random() * neighbors.length);
            const neighbor = neighbors[index];
            cell.link(neighbor);
        }
    });
  }
}


export class AldousBroder {
    static on(grid: BaseGrid): void {
        let cell = grid.randomCell();
        if (!cell) return;
        
        let unvisited = grid.size() - 1;

        while (unvisited > 0) {
            const neighbors = cell.neighbors();
            const neighbor = neighbors[Math.floor(Math.random() * neighbors.length)];
            
            if (neighbor.links.size === 0) {
                cell.link(neighbor);
                unvisited -= 1;
            }
            cell = neighbor;
        }
    }
}

export class Wilson {
    static on(grid: BaseGrid): void {
        const unvisited = grid.cells();
        if (unvisited.length === 0) return;

        // Mark the first random cell as visited
        const first = unvisited.splice(Math.floor(Math.random() * unvisited.length), 1)[0];

        while (unvisited.length > 0) {
            let cell = unvisited[Math.floor(Math.random() * unvisited.length)];
            let path = [cell];

            while (!first.links.has(cell) && unvisited.includes(cell)) {
                const neighbors = cell.neighbors();
                cell = neighbors[Math.floor(Math.random() * neighbors.length)];
                const position = path.indexOf(cell);
                if (position >= 0) {
                    path.splice(position + 1);
                } else {
                    path.push(cell);
                }
            }

            for (let i = 0; i < path.length - 1; i++) {
                path[i].link(path[i+1]);
                const index = unvisited.indexOf(path[i]);
                if (index > -1) {
                    unvisited.splice(index, 1);
                }
            }
             const lastCellIndex = unvisited.indexOf(path[path.length-1]);
             if (lastCellIndex > -1) {
                  unvisited.splice(lastCellIndex, 1);
             }
        }
    }
}

export class HuntAndKill {
    static on(grid: BaseGrid): void {
        let current = grid.randomCell();
        if (!current) return;

        while (current) {
            const unvisitedNeighbors = current.neighbors().filter(n => n.links.size === 0);

            if (unvisitedNeighbors.length > 0) {
                const neighbor = unvisitedNeighbors[Math.floor(Math.random() * unvisitedNeighbors.length)];
                current.link(neighbor);
                current = neighbor;
            } else {
                current = null;
                grid.eachCell(cell => {
                    if (current || !cell) return;
                    
                    if (cell.links.size === 0) {
                        const visitedNeighbors = cell.neighbors().filter(n => n.links.size !== 0);
                        if (visitedNeighbors.length > 0) {
                            current = cell;
                            const neighbor = visitedNeighbors[Math.floor(Math.random() * visitedNeighbors.length)];
                            current.link(neighbor);
                        }
                    }
                });
            }
        }
    }
}


export class Dijkstra {
  static solve(startCell: Cell): Distances {
    const distances = new Distances(startCell);
    const frontier: Cell[] = [startCell];

    while (frontier.length > 0) {
      frontier.sort((a, b) => distances.get(a)! - distances.get(b)!);
      const current = frontier.shift()!;
      
      for (const neighbor of current.links) {
        const newDistance = distances.get(current)! + 1;
        if (distances.get(neighbor) === undefined || newDistance < distances.get(neighbor)!) {
          distances.set(neighbor, newDistance);
          frontier.push(neighbor);
        }
      }
    }
    return distances;
  }
}

const findExtremeCell = (
    grid: BaseGrid, 
    dimension: 'row' | 'col', 
    direction: 'min' | 'max'
): Cell | null => {
    let extremeCells: Cell[] = [];
    let extremeValue: number | null = null;

    grid.eachCell(cell => {
        if (!cell) return;
        
        const value = cell[dimension];

        if (extremeValue === null) {
            extremeValue = value;
            extremeCells.push(cell);
        } else if (direction === 'min' && value < extremeValue) {
            extremeValue = value;
            extremeCells = [cell];
        } else if (direction === 'max' && value > extremeValue) {
            extremeValue = value;
            extremeCells = [cell];
        } else if (value === extremeValue) {
            extremeCells.push(cell);
        }
    });
    
    if (extremeCells.length === 0) {
        return null;
    }
    
    // Of the extreme cells, find the one closest to the center of the other dimension
    if (dimension === 'row') {
        const centerCol = Math.floor(grid.columns / 2);
        extremeCells.sort((a, b) => Math.abs(a.col - centerCol) - Math.abs(b.col - centerCol));
    } else { // dimension === 'col'
        const centerRow = Math.floor(grid.rows / 2);
        extremeCells.sort((a, b) => Math.abs(a.row - centerRow) - Math.abs(b.row - centerRow));
    }
    
    return extremeCells[0];
};


const findNearestToPoint = (grid: BaseGrid, r: number, c: number): Cell | null => {
    let cell = grid.getCell(r, c);
    if (cell) return cell;

    let radius = 1;
    while (true) {
        let hasMoreCellsToCheck = false;
        // Iterate over the perimeter of a square of the current radius
        for (let i = -radius; i <= radius; i++) {
            for (let j = -radius; j <= radius; j++) {
                if (Math.abs(i) !== radius && Math.abs(j) !== radius) {
                    continue;
                }
                
                const checkR = r + i;
                const checkC = c + j;

                if (checkR >= 0 && checkR < grid.rows && checkC >= 0 && checkC < grid.columns) {
                    hasMoreCellsToCheck = true;
                    cell = grid.getCell(checkR, checkC);
                    if (cell) return cell;
                }
            }
        }
        
        if (!hasMoreCellsToCheck) {
            return null; // Search expanded beyond grid, no cell found
        }
        radius++;
    }
};

export const getEntryExitPoints = (grid: BaseGrid, preset: EntryExitPreset): {start: Cell | null, end: Cell | null} => {
    switch(preset) {
        case EntryExitPreset.TOP_BOTTOM:
            return { 
                start: findExtremeCell(grid, 'row', 'min'), 
                end: findExtremeCell(grid, 'row', 'max') 
            };
        case EntryExitPreset.LEFT_RIGHT:
            return { 
                start: findExtremeCell(grid, 'col', 'min'), 
                end: findExtremeCell(grid, 'col', 'max') 
            };
        case EntryExitPreset.TOP_LEFT_BOTTOM_RIGHT:
            return { 
                start: findNearestToPoint(grid, 0, 0), 
                end: findNearestToPoint(grid, grid.rows - 1, grid.columns - 1) 
            };
        case EntryExitPreset.RANDOM_EDGE: {
            const edgeCells: Cell[] = [];
            grid.eachCell(cell => {
                if (!cell) return;
                
                // An edge cell has at least one null neighbor
                if (cell.north === null || cell.south === null || cell.east === null || cell.west === null) {
                    edgeCells.push(cell);
                }
            });

            if (edgeCells.length < 2) {
                return { start: null, end: null };
            }

            // Pick two distinct random indices
            let startIndex = Math.floor(Math.random() * edgeCells.length);
            let endIndex = Math.floor(Math.random() * edgeCells.length);

            while (startIndex === endIndex) {
                endIndex = Math.floor(Math.random() * edgeCells.length);
            }

            return { start: edgeCells[startIndex], end: edgeCells[endIndex] };
        }
        case EntryExitPreset.NONE:
        default:
            return { start: null, end: null };
    }
}