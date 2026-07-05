import JSZip from 'jszip';
import { Grid, Mask, Cell, ThemeColors, MarkerOptions, MarkerType, ArrowPosition, IndividualMarkerOptions } from '../types';

interface ExportOptions {
    grid: Grid;
    mask: Mask;
    cellSize: number;
    solutionPath: Cell[] | null;
    startCell: Cell | null;
    endCell: Cell | null;
    bgImageSrc: string | null;
    bgImageOpacity: number;
    includeSolution: boolean;
    filename: string;
    bgColor: 'theme' | 'white' | 'transparent';
    themeColors: ThemeColors;
    markerOptions: MarkerOptions;
}

type PointingDirection = 'up' | 'down' | 'left' | 'right';

const triggerDownload = (href: string, filename: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (href.startsWith('blob:') || href.startsWith('data:')) {
        URL.revokeObjectURL(href);
    }
};

const imageToDataURL = (src: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                reject(new Error("Could not get canvas context for image conversion."));
                return;
            }
            ctx.drawImage(img, 0, 0);
            const dataURL = canvas.toDataURL('image/png');
            resolve(dataURL);
        };
        img.onerror = reject;
        img.src = src;
    });
};

const getArrowPositionAndDirection = (
    cell: Cell, 
    position: ArrowPosition, 
    padding: number, 
    cellSize: number
): { x: number, y: number, direction: PointingDirection } => {
    let x = (cell.col + 0.5) * cellSize;
    let y = (cell.row + 0.5) * cellSize;
    let direction: PointingDirection;

    switch(position) {
        case ArrowPosition.TOP: 
            y = cell.row * cellSize - padding; 
            direction = 'down'; // Arrow at top points down
            break;
        case ArrowPosition.BOTTOM:
            y = (cell.row + 1) * cellSize + padding;
            direction = 'up'; // Arrow at bottom points up
            break;
        case ArrowPosition.LEFT:
            x = cell.col * cellSize - padding;
            direction = 'right'; // Arrow at left points right
            break;
        case ArrowPosition.RIGHT:
            x = (cell.col + 1) * cellSize + padding;
            direction = 'left'; // Arrow at right points left
            break;
    }
    return { x, y, direction };
};

const drawArrow = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    direction: PointingDirection
) => {
    ctx.beginPath();
    let p1x, p1y, p2x, p2y, tipX, tipY;

    // Define arrow shape based on pointing direction
    switch(direction) {
        case 'up':
            tipX = x; tipY = y - size / 2;
            p1x = x - size / 2; p1y = y + size / 2;
            p2x = x + size / 2; p2y = y + size / 2;
            break;
        case 'down':
            tipX = x; tipY = y + size / 2;
            p1x = x - size / 2; p1y = y - size / 2;
            p2x = x + size / 2; p2y = y - size / 2;
            break;
        case 'left':
            tipX = x - size / 2; tipY = y;
            p1x = x + size / 2; p1y = y - size / 2;
            p2x = x + size / 2; p2y = y + size / 2;
            break;
        case 'right':
            tipX = x + size / 2; tipY = y;
            p1x = x - size / 2; p1y = y - size / 2;
            p2x = x - size / 2; p2y = y + size / 2;
            break;
    }
    
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.closePath();
    ctx.fill();
};

const calculateExportDimensions = (options: ExportOptions) => {
    const { grid, cellSize, startCell, endCell, markerOptions } = options;
    const rows = grid.length;
    const cols = grid[0].length;
    const mazeWidth = cols * cellSize;
    const mazeHeight = rows * cellSize;
  
    let minX = 0;
    let minY = 0;
    let maxX = mazeWidth;
    let maxY = mazeHeight;
  
    const checkMarker = (cell: Cell | null, markerOpts: IndividualMarkerOptions) => {
        if (!cell || markerOpts.type !== MarkerType.ARROW) return;
        
        const size = markerOpts.size * cellSize;
        const padding = markerOpts.padding * cellSize;
        const { x, y } = getArrowPositionAndDirection(cell, markerOpts.position, padding, cellSize);
    
        const halfSize = size / 2;
        const markerMinX = x - halfSize;
        const markerMaxX = x + halfSize;
        const markerMinY = y - halfSize;
        const markerMaxY = y + halfSize;
      
        minX = Math.min(minX, markerMinX);
        maxX = Math.max(maxX, markerMaxX);
        minY = Math.min(minY, markerMinY);
        maxY = Math.max(maxY, markerMaxY);
    };
  
    checkMarker(startCell, markerOptions.start);
    checkMarker(endCell, markerOptions.end);
    
    // Add some aesthetic padding around the entire drawing
    const PADDING = cellSize * 0.5;
    minX -= PADDING;
    minY -= PADDING;
    maxX += PADDING;
    maxY += PADDING;
  
    const finalWidth = maxX - minX;
    const finalHeight = maxY - minY;
    const offsetX = -minX;
    const offsetY = -minY;
  
    return { finalWidth, finalHeight, offsetX, offsetY };
};


const drawMazeToCanvas = async (canvas: HTMLCanvasElement, options: ExportOptions) => {
    const { grid, cellSize, solutionPath, startCell, endCell, bgImageSrc, bgImageOpacity, includeSolution, bgColor, themeColors, markerOptions } = options;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Could not get canvas context for exporting.");

    const { finalWidth, finalHeight, offsetX, offsetY } = calculateExportDimensions(options);
    const mazeWidth = grid[0].length * cellSize;
    const mazeHeight = grid.length * cellSize;

    canvas.width = finalWidth;
    canvas.height = finalHeight;

    // Draw full-canvas background color first
    if (bgColor === 'white') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, finalWidth, finalHeight);
    } else if (bgColor === 'theme' && themeColors.background) {
        ctx.fillStyle = themeColors.background;
        ctx.fillRect(0, 0, finalWidth, finalHeight);
    }

    // Apply translation for all maze content
    ctx.save();
    ctx.translate(offsetX, offsetY);

    // Draw background image if it exists, aligned with the maze grid
    if (bgColor === 'theme' && bgImageSrc) {
        const img = new Image();
        img.crossOrigin = "Anonymous";
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = reject;
            img.src = bgImageSrc;
        });
        ctx.globalAlpha = bgImageOpacity;
        ctx.drawImage(img, 0, 0, mazeWidth, mazeHeight);
        ctx.globalAlpha = 1.0;
    }

    // Draw Walls
    ctx.strokeStyle = themeColors.walls;
    ctx.lineWidth = Math.max(1, cellSize / 5);
    ctx.lineCap = 'square';
    ctx.beginPath();
    const isStartOrEnd = (cell: Cell) => cell === startCell || cell === endCell;

    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[0].length; c++) {
            const cell = grid[r][c];
            if (!cell) continue;

            const x1 = c * cellSize;
            const y1 = r * cellSize;
            const x2 = (c + 1) * cellSize;
            const y2 = (r + 1) * cellSize;
            
            if (!cell.isLinked(cell.north)) { if (!(isStartOrEnd(cell) && cell.north === null)) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y1); } }
            if (!cell.isLinked(cell.west)) { if (!(isStartOrEnd(cell) && cell.west === null)) { ctx.moveTo(x1, y1); ctx.lineTo(x1, y2); } }
            if (!cell.isLinked(cell.east)) { if (!(isStartOrEnd(cell) && cell.east === null)) { ctx.moveTo(x2, y1); ctx.lineTo(x2, y2); } }
            if (!cell.isLinked(cell.south)) { if (!(isStartOrEnd(cell) && cell.south === null)) { ctx.moveTo(x1, y2); ctx.lineTo(x2, y2); } }
        }
    }
    ctx.stroke();
    ctx.lineCap = 'butt'; // Reset to default

    // Draw Solution Path
    if (includeSolution && solutionPath) {
        ctx.strokeStyle = themeColors.solution;
        ctx.lineWidth = Math.max(1, cellSize / 3);
        ctx.lineCap = "round";
        ctx.beginPath();
        solutionPath.forEach((cell, index) => {
            const x = (cell.col + 0.5) * cellSize;
            const y = (cell.row + 0.5) * cellSize;
            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.stroke();
        ctx.lineCap = 'butt'; // Reset to default
    }

    // Draw Start/End Markers
    const { start: startOpts, end: endOpts } = markerOptions;
    if (startCell) {
        ctx.fillStyle = themeColors.startMarker;
        if (startOpts.type === MarkerType.CIRCLE) {
            const r = Math.max(1.5, (cellSize * 0.35) * startOpts.size);
            ctx.beginPath();
            ctx.arc((startCell.col + 0.5) * cellSize, (startCell.row + 0.5) * cellSize, r, 0, 2 * Math.PI);
            ctx.fill();
        } else {
            const size = (cellSize) * startOpts.size;
            const padding = startOpts.padding * cellSize;
            const { x, y, direction } = getArrowPositionAndDirection(startCell, startOpts.position, padding, cellSize);
            drawArrow(ctx, x, y, size, direction);
        }
    }
    if (endCell) {
        ctx.fillStyle = themeColors.endMarker;
        if (endOpts.type === MarkerType.CIRCLE) {
            const r = Math.max(1.5, (cellSize * 0.35) * endOpts.size);
            ctx.beginPath();
            ctx.arc((endCell.col + 0.5) * cellSize, (endCell.row + 0.5) * cellSize, r, 0, 2 * Math.PI);
            ctx.fill();
        } else {
            const size = (cellSize) * endOpts.size;
            const padding = endOpts.padding * cellSize;
            const { x, y, direction } = getArrowPositionAndDirection(endCell, endOpts.position, padding, cellSize);
            drawArrow(ctx, x, y, size, direction);
        }
    }

    ctx.restore(); // Restore from translation
}

const generatePNGBlob = async (options: ExportOptions): Promise<Blob | null> => {
    const canvas = document.createElement('canvas');
    await drawMazeToCanvas(canvas, options);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
};

const getArrowSVGPath = (
    cell: Cell,
    markerOptions: IndividualMarkerOptions,
    cellSize: number
): string => {
    const baseArrowSize = cellSize;
    const arrowSize = baseArrowSize * markerOptions.size;
    const padding = markerOptions.padding * cellSize;

    const { x, y, direction } = getArrowPositionAndDirection(cell, markerOptions.position, padding, cellSize);
    
    let p1x, p1y, p2x, p2y, tipX, tipY;
    
    switch(direction) {
        case 'up': tipX = x; tipY = y - arrowSize / 2; p1x = x - arrowSize / 2; p1y = y + arrowSize / 2; p2x = x + arrowSize / 2; p2y = y + arrowSize / 2; break;
        case 'down': tipX = x; tipY = y + arrowSize / 2; p1x = x - arrowSize / 2; p1y = y - arrowSize / 2; p2x = x + arrowSize / 2; p2y = y - arrowSize / 2; break;
        case 'left': tipX = x - arrowSize / 2; tipY = y; p1x = x + arrowSize / 2; p1y = y - arrowSize / 2; p2x = x + arrowSize / 2; p2y = y + arrowSize / 2; break;
        case 'right': tipX = x + arrowSize / 2; tipY = y; p1x = x - arrowSize / 2; p1y = y - arrowSize / 2; p2x = x - arrowSize / 2; p2y = y + arrowSize / 2; break;
    }
    return `M${tipX},${tipY} L${p1x},${p1y} L${p2x},${p2y} Z`;
};

const generateSVGString = async (options: ExportOptions): Promise<string> => {
    const { grid, cellSize, solutionPath, startCell, endCell, bgImageSrc, bgImageOpacity, includeSolution, bgColor, themeColors, markerOptions } = options;
    
    const { finalWidth, finalHeight, offsetX, offsetY } = calculateExportDimensions(options);
    const mazeWidth = grid[0].length * cellSize;
    const mazeHeight = grid.length * cellSize;

    let svgParts = [`<svg width="${finalWidth}" height="${finalHeight}" viewBox="0 0 ${finalWidth} ${finalHeight}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">`];

    // Draw full-svg background color
    if (bgColor === 'white') {
        svgParts.push(`<rect width="100%" height="100%" fill="#ffffff" />`);
    } else if (bgColor === 'theme' && themeColors.background) {
        svgParts.push(`<rect width="100%" height="100%" fill="${themeColors.background}" />`);
    }

    // Start a group with the required transform for all maze content
    svgParts.push(`<g transform="translate(${offsetX}, ${offsetY})">`);

    // Background Image
    if (bgColor === 'theme' && bgImageSrc) {
        try {
            const dataUrl = await imageToDataURL(bgImageSrc);
            svgParts.push(`<image href="${dataUrl}" x="0" y="0" width="${mazeWidth}" height="${mazeHeight}" opacity="${bgImageOpacity}" />`);
        } catch (e) {
            console.error("Could not embed image in SVG, skipping:", e);
        }
    }

    // Walls
    const wallColor = themeColors.walls;
    const wallWidth = Math.max(1, cellSize / 5);
    let wallPathData = '';
    const isStartOrEnd = (cell: Cell) => cell === startCell || cell === endCell;

    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[0].length; c++) {
            const cell = grid[r][c];
            if (!cell) continue;

            const x1 = c * cellSize;
            const y1 = r * cellSize;
            const x2 = (c + 1) * cellSize;
            const y2 = (r + 1) * cellSize;

            if (!cell.isLinked(cell.north) && !(isStartOrEnd(cell) && cell.north === null)) wallPathData += `M${x1},${y1} L${x2},${y1} `;
            if (!cell.isLinked(cell.west) && !(isStartOrEnd(cell) && cell.west === null)) wallPathData += `M${x1},${y1} L${x1},${y2} `;
            if (!cell.isLinked(cell.east) && !(isStartOrEnd(cell) && cell.east === null)) wallPathData += `M${x2},${y1} L${x2},${y2} `;
            if (!cell.isLinked(cell.south) && !(isStartOrEnd(cell) && cell.south === null)) wallPathData += `M${x1},${y2} L${x2},${y2} `;
        }
    }
    svgParts.push(`<path d="${wallPathData}" stroke="${wallColor}" stroke-width="${wallWidth}" stroke-linecap="square" />`);

    // Solution
    if (includeSolution && solutionPath) {
        const points = solutionPath.map(cell => `${(cell.col + 0.5) * cellSize},${(cell.row + 0.5) * cellSize}`).join(' ');
        const solutionColor = themeColors.solution;
        const solutionWidth = Math.max(1, cellSize / 3);
        svgParts.push(`<polyline points="${points}" fill="none" stroke="${solutionColor}" stroke-width="${solutionWidth}" stroke-linecap="round"/>`);
    }

    // Markers
    const { start: startOpts, end: endOpts } = markerOptions;

    // Start Marker
    if (startCell) {
        if (startOpts.type === MarkerType.CIRCLE) {
            const baseRadius = cellSize * 0.35;
            const markerRadius = Math.max(1.5, baseRadius * startOpts.size);
            const cx = (startCell.col + 0.5) * cellSize;
            const cy = (startCell.row + 0.5) * cellSize;
            svgParts.push(`<circle cx="${cx}" cy="${cy}" r="${markerRadius}" fill="${themeColors.startMarker}" />`);
        } else if (startOpts.type === MarkerType.ARROW) {
            const pathData = getArrowSVGPath(startCell, startOpts, cellSize);
            svgParts.push(`<path d="${pathData}" fill="${themeColors.startMarker}" />`);
        }
    }

    // End Marker
    if (endCell) {
        if (endOpts.type === MarkerType.CIRCLE) {
            const baseRadius = cellSize * 0.35;
            const markerRadius = Math.max(1.5, baseRadius * endOpts.size);
            const cx = (endCell.col + 0.5) * cellSize;
            const cy = (endCell.row + 0.5) * cellSize;
            svgParts.push(`<circle cx="${cx}" cy="${cy}" r="${markerRadius}" fill="${themeColors.endMarker}" />`);
        } else if (endOpts.type === MarkerType.ARROW) {
            const pathData = getArrowSVGPath(endCell, endOpts, cellSize);
            svgParts.push(`<path d="${pathData}" fill="${themeColors.endMarker}" />`);
        }
    }

    // End the transform group
    svgParts.push(`</g>`);
    svgParts.push(`</svg>`);
    return svgParts.join('\n');
};

export const downloadAsPNG = async (options: ExportOptions) => {
    const blob = await generatePNGBlob(options);
    if(blob) {
      const url = URL.createObjectURL(blob);
      triggerDownload(url, options.filename);
    }
};

export const downloadAsSVG = async (options: ExportOptions) => {
    const svgString = await generateSVGString(options);
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, options.filename);
};

export const downloadAsZip = async (baseOptions: ExportOptions, fileType: 'png' | 'svg' | 'all') => {
    const zip = new JSZip();
    
    // Create a cleaner base name for files inside the zip by stripping bundle-specific suffixes and the extension.
    const internalBaseName = baseOptions.filename.replace(/_png_bundle\.zip$|_svg_bundle\.zip$|_super_bundle\.zip$/i, '');
    
    const mazeOnlyOptions = { ...baseOptions, includeSolution: false };
    const solutionOptions = { ...baseOptions, includeSolution: true };

    // --- Generate PNGs if needed ---
    if (fileType === 'png' || fileType === 'all') {
        const mazePngBlob = await generatePNGBlob(mazeOnlyOptions);
        const solutionPngBlob = await generatePNGBlob(solutionOptions);

        const mazeOnlyFilename = `${internalBaseName}_maze_only.png`;
        const solutionFilename = `${internalBaseName}_solution.png`;

        if (mazePngBlob) zip.file(mazeOnlyFilename, mazePngBlob);
        if (solutionPngBlob) zip.file(solutionFilename, solutionPngBlob);
    }

    // --- Generate SVGs if needed ---
    if (fileType === 'svg' || fileType === 'all') {
        const mazeSvgString = await generateSVGString(mazeOnlyOptions);
        const solutionSvgString = await generateSVGString(solutionOptions);
        
        const mazeOnlyFilename = `${internalBaseName}_maze_only.svg`;
        const solutionFilename = `${internalBaseName}_solution.svg`;
        
        zip.file(mazeOnlyFilename, mazeSvgString);
        zip.file(solutionFilename, solutionSvgString);
    }
    
    // Generate the zip file and trigger download
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(URL.createObjectURL(zipBlob), baseOptions.filename);
};