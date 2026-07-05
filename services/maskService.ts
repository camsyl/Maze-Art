import { Mask } from '../types';

export const createMaskFromImage = (
  imageData: ImageData,
  threshold: number,
  granularity: number,
  isInverted: boolean = false,
): Mask => {
  const { width, height } = imageData;
  if (granularity < 1) granularity = 1;

  const maskWidth = Math.floor(width / granularity);
  const maskHeight = Math.floor(height / granularity);

  if (maskWidth === 0 || maskHeight === 0) return [];

  const mask: Mask = Array.from({ length: maskHeight }, () => Array(maskWidth).fill(false));

  for (let r = 0; r < maskHeight; r++) {
    for (let c = 0; c < maskWidth; c++) {
      const startX = c * granularity;
      const startY = r * granularity;
      let totalGrayscale = 0;
      let pixelCount = 0;

      for (let y = startY; y < startY + granularity && y < height; y++) {
        for (let x = startX; x < startX + granularity && x < width; x++) {
          const i = (y * width + x) * 4;
          const R = imageData.data[i];
          const G = imageData.data[i + 1];
          const B = imageData.data[i + 2];
          totalGrayscale += (R + G + B) / 3;
          pixelCount++;
        }
      }
      
      const avgGrayscale = pixelCount > 0 ? totalGrayscale / pixelCount : 255;
      
      const isDark = avgGrayscale < threshold;
      if (isInverted ? !isDark : isDark) {
        mask[r][c] = true;
      }
    }
  }
  // Connect any disparate parts of the mask to ensure a single, solvable area.
  return connectComponents(mask);
};

/**
 * Scales down a boolean mask by a given integer factor.
 * This is used to adjust the effective "path width" of a maze.
 * @param mask The original high-resolution mask.
 * @param factor The scaling factor (e.g., 2 means 2x2 blocks become 1 cell).
 * @returns A new, smaller mask.
 */
export const scaleDownMask = (mask: Mask, factor: number): Mask => {
    if (factor <= 1) return mask;

    const oldHeight = mask.length;
    if (oldHeight === 0) return [];
    const oldWidth = mask[0].length;
    if (oldWidth === 0) return [[]];

    const newHeight = Math.ceil(oldHeight / factor);
    const newWidth = Math.ceil(oldWidth / factor);
    const newMask: Mask = Array.from({ length: newHeight }, () => Array(newWidth).fill(false));

    for (let r = 0; r < newHeight; r++) {
        for (let c = 0; c < newWidth; c++) {
            let hasTrueCell = false;
            const startY = r * factor;
            const startX = c * factor;

            for (let yOffset = 0; yOffset < factor; yOffset++) {
                for (let xOffset = 0; xOffset < factor; xOffset++) {
                    const checkY = startY + yOffset;
                    const checkX = startX + xOffset;
                    if (checkY < oldHeight && checkX < oldWidth && mask[checkY][checkX]) {
                        hasTrueCell = true;
                        break;
                    }
                }
                if (hasTrueCell) break;
            }
            newMask[r][c] = hasTrueCell;
        }
    }
    return newMask;
};


type Point = [number, number];
type Component = Point[];

const findComponents = (mask: Mask): Component[] => {
  if (!mask || mask.length === 0 || mask[0].length === 0) {
    return [];
  }
  const rows = mask.length;
  const cols = mask[0].length;
  const visited: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
  const components: Component[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c] && !visited[r][c]) {
        const currentComponent: Component = [];
        const queue: Point[] = [[r, c]];
        visited[r][c] = true;
        
        let head = 0;
        while(head < queue.length) {
            const [currentRow, currentCol] = queue[head++];
            currentComponent.push([currentRow, currentCol]);

            // Use 4-way orthogonal check to match maze generator's connectivity
            const deltas = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // N, S, W, E
            for (const [dr, dc] of deltas) {
                const nr = currentRow + dr;
                const nc = currentCol + dc;

                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && mask[nr][nc] && !visited[nr][nc]) {
                    visited[nr][nc] = true;
                    queue.push([nr, nc]);
                }
            }
        }
        components.push(currentComponent);
      }
    }
  }
  return components;
};

const drawBridge = (mask: Mask, p1: Point, p2: Point) => {
    let [r1, c1] = p1;
    let [r2, c2] = p2;
    
    const dr = r2 - r1;
    const dc = c2 - c1;
    const steps = Math.max(Math.abs(dr), Math.abs(dc));

    if (steps === 0) return;

    const r_inc = dr / steps;
    const c_inc = dc / steps;

    let r = r1;
    let c = c1;
    
    const thickness = 2; // cells

    for (let i = 0; i <= steps; i++) {
        const r_base = Math.round(r);
        const c_base = Math.round(c);

        for (let ro = 0; ro < thickness; ro++) {
            for (let co = 0; co < thickness; co++) {
                const nr = r_base + ro;
                const nc = c_base + co;
                if (nr >= 0 && nr < mask.length && nc >= 0 && nc < mask[0].length) {
                    mask[nr][nc] = true;
                }
            }
        }

        r += r_inc;
        c += c_inc;
    }
}

const connectComponents = (mask: Mask): Mask => {
    const components = findComponents(mask);
    if (components.length <= 1) {
        return mask;
    }

    // Sort components by size (desc) and start with the largest.
    components.sort((a, b) => b.length - a.length);
    
    const mainComponent = components.shift()!;
    
    while(components.length > 0) {
        let bestConnection = {
            distSq: Infinity,
            p1: null as Point | null,
            p2: null as Point | null,
            closestCompIndex: -1
        };

        // Find the closest point from the main component to any point in any other component
        for(let i = 0; i < components.length; i++) {
            const currentComponent = components[i];
            for (const p1 of mainComponent) {
                for (const p2 of currentComponent) {
                    const distSq = (p1[0] - p2[0])**2 + (p1[1] - p2[1])**2;
                    if (distSq < bestConnection.distSq) {
                        bestConnection = { distSq, p1, p2, closestCompIndex: i };
                    }
                }
            }
        }
        
        const { p1, p2, closestCompIndex } = bestConnection;

        if (p1 && p2) {
            drawBridge(mask, p1, p2);
            // Merge the connected component into the main one and remove it from the list.
            const [mergedComponent] = components.splice(closestCompIndex, 1);
            mainComponent.push(...mergedComponent);
        } else {
            // Should not happen if components are not empty
            break;
        }
    }

    return mask;
};

export const createMaskFromText = (
  text: string,
  fontFamily: string,
  fontSize: number,
  upscaleFactor: number = 1,
): Mask => {
  // Use a fixed base granularity of 1 for highest detail
  const baseGranularity = 1;
  const actualFontSize = fontSize * upscaleFactor;
  const font = `bold ${actualFontSize}px ${fontFamily}`;

  // Use a temporary canvas to measure the text dimensions
  const tempCtx = document.createElement('canvas').getContext('2d');
  if (!tempCtx) throw new Error("Could not get canvas context for text measurement");
  tempCtx.font = font;
  const metrics = tempCtx.measureText(text);

  // Calculate the actual bounding box height. Some browsers may not have it, so fallback to font size.
  const textHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  
  if (!text || !isFinite(textHeight) || textHeight === 0) {
    return []; // Return an empty mask if there's no text or font is invalid/still loading
  }

  // Set padding relative to font size to ensure text isn't cut off at large sizes.
  const padding = Math.max(5 * upscaleFactor, Math.ceil(actualFontSize * 0.1));

  const canvasWidth = Math.ceil(metrics.width) + padding * 2;
  const canvasHeight = Math.ceil(textHeight) + padding * 2;

  // Create the final canvas with the calculated dimensions
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Could not get canvas context for text mask");

  // Draw the text onto the canvas
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'black';
  ctx.font = font;
  ctx.textAlign = 'center';
  
  // Manually calculate the Y position to ensure perfect vertical centering.
  // 'textBaseline: middle' can be inconsistent. This is more reliable.
  const y = padding + metrics.actualBoundingBoxAscent;
  ctx.fillText(text, canvas.width / 2, y);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // Use the fixed base granularity to create the mask. This also handles connecting components.
  const mask = createMaskFromImage(imageData, 128, baseGranularity, false);

  return mask;
};
