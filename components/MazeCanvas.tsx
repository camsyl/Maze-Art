

import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Grid, Cell, Mask, ThemeColors, MarkerOptions, MarkerType, ArrowPosition } from '../types';

interface MazeCanvasProps {
  grid: Grid | null;
  mask: Mask | null;
  cellSize: number;
  solutionPath: Cell[] | null;
  showSolution: boolean;
  startCell: Cell | null;
  endCell: Cell | null;
  bgImageSrc: string | null;
  showBgImage: boolean;
  bgImageOpacity: number;
  themeColors: ThemeColors;
  markerOptions: MarkerOptions;
}

interface View {
  scale: number;
  offset: { x: number; y: number };
}

type PointingDirection = 'up' | 'down' | 'left' | 'right';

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
        case 'up': tipX = x; tipY = y - size / 2; p1x = x - size / 2; p1y = y + size / 2; p2x = x + size / 2; p2y = y + size / 2; break;
        case 'down': tipX = x; tipY = y + size / 2; p1x = x - size / 2; p1y = y - size / 2; p2x = x + size / 2; p2y = y - size / 2; break;
        case 'left': tipX = x - size / 2; tipY = y; p1x = x + size / 2; p1y = y - size / 2; p2x = x + size / 2; p2y = y + size / 2; break;
        case 'right': tipX = x + size / 2; tipY = y; p1x = x - size / 2; p1y = y - size / 2; p2x = x - size / 2; p2y = y + size / 2; break;
    }
    
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.closePath();
    ctx.fill();
}

const getArrowPositionAndDirection = (cell: Cell, position: ArrowPosition, padding: number, cellSize: number): { x: number, y: number, direction: PointingDirection } => {
    let x = (cell.col + 0.5) * cellSize;
    let y = (cell.row + 0.5) * cellSize;
    let direction: PointingDirection;

    switch(position) {
        case ArrowPosition.TOP: y = cell.row * cellSize - padding; direction = 'down'; break;
        case ArrowPosition.BOTTOM: y = (cell.row + 1) * cellSize + padding; direction = 'up'; break;
        case ArrowPosition.LEFT: x = cell.col * cellSize - padding; direction = 'right'; break;
        case ArrowPosition.RIGHT: x = (cell.col + 1) * cellSize + padding; direction = 'left'; break;
    }
    return { x, y, direction };
};

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 20;

const MazeCanvas: React.FC<MazeCanvasProps> = ({ 
  grid, cellSize, mask, solutionPath, showSolution, startCell, endCell, 
  bgImageSrc, showBgImage, bgImageOpacity, themeColors, markerOptions
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [view, setView] = useState<View>({ scale: 1, offset: { x: 0, y: 0 } });
  
  const getMazeDimensions = useCallback(() => {
    if (!grid || grid.length === 0 || !grid[0] || grid[0].length === 0) {
      return { mazeWidth: 500, mazeHeight: 300 };
    }
    const rows = grid.length;
    const cols = grid[0].length;
    return { mazeWidth: cols * cellSize, mazeHeight: rows * cellSize };
  }, [grid, cellSize]);

  const resetView = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const { mazeWidth, mazeHeight } = getMazeDimensions();
    const { clientWidth, clientHeight } = container;
    
    if (mazeWidth === 0 || mazeHeight === 0) return;

    const scaleX = clientWidth / mazeWidth;
    const scaleY = clientHeight / mazeHeight;
    const scale = Math.min(scaleX, scaleY) * 0.9; // 0.9 for padding

    const offsetX = (clientWidth - mazeWidth * scale) / 2;
    const offsetY = (clientHeight - mazeHeight * scale) / 2;

    setView({ scale: Math.max(MIN_ZOOM, scale), offset: { x: offsetX, y: offsetY } });
  }, [getMazeDimensions]);
  
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (themeColors.background) {
        ctx.fillStyle = themeColors.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.translate(view.offset.x, view.offset.y);
    ctx.scale(view.scale, view.scale);

    if (!grid || !mask || grid.length === 0 || grid[0]?.length === 0) {
      ctx.restore(); // restore to draw text in screen space
      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      const { mazeWidth, mazeHeight } = getMazeDimensions();
      ctx.fillText("Generate a mask and click 'Generate Maze'", mazeWidth / 2, mazeHeight / 2);
      return;
    }
    
    // Draw background image
    if (showBgImage && imageRef.current && bgImageSrc) {
        const { mazeWidth, mazeHeight } = getMazeDimensions();
        ctx.globalAlpha = bgImageOpacity;
        ctx.drawImage(imageRef.current, 0, 0, mazeWidth, mazeHeight);
        ctx.globalAlpha = 1.0;
    }
    
    // Draw Walls
    ctx.strokeStyle = themeColors.walls;
    ctx.lineWidth = Math.max(1 / view.scale, cellSize / 5);
    ctx.lineCap = 'square';
    ctx.beginPath();
    const isStartOrEnd = (cell: Cell) => cell === startCell || cell === endCell;

    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[0].length; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        const x1 = c * cellSize, y1 = r * cellSize, x2 = (c + 1) * cellSize, y2 = (r + 1) * cellSize;
        if (!cell.isLinked(cell.north) && !(isStartOrEnd(cell) && cell.north === null)) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y1); }
        if (!cell.isLinked(cell.west) && !(isStartOrEnd(cell) && cell.west === null)) { ctx.moveTo(x1, y1); ctx.lineTo(x1, y2); }
        if (!cell.isLinked(cell.east) && !(isStartOrEnd(cell) && cell.east === null)) { ctx.moveTo(x2, y1); ctx.lineTo(x2, y2); }
        if (!cell.isLinked(cell.south) && !(isStartOrEnd(cell) && cell.south === null)) { ctx.moveTo(x1, y2); ctx.lineTo(x2, y2); }
      }
    }
    ctx.stroke();

    // Draw Solution Path
    if (showSolution && solutionPath) {
        ctx.strokeStyle = themeColors.solution;
        ctx.lineWidth = Math.max(1 / view.scale, cellSize / 3);
        ctx.lineCap = "round";
        ctx.beginPath();
        solutionPath.forEach((cell, index) => {
            const x = (cell.col + 0.5) * cellSize, y = (cell.row + 0.5) * cellSize;
            if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
    }
    
    // Draw Start/End Markers
    const { start: startOpts, end: endOpts } = markerOptions;
    if (startCell) {
        ctx.fillStyle = themeColors.startMarker;
        if (startOpts.type === MarkerType.CIRCLE) {
            const r = Math.max(1.5 / view.scale, (cellSize * 0.35) * startOpts.size);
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
            const r = Math.max(1.5 / view.scale, (cellSize * 0.35) * endOpts.size);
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

    ctx.restore();
  }, [
      grid, cellSize, mask, solutionPath, showSolution, startCell, endCell, 
      showBgImage, bgImageOpacity, themeColors, markerOptions, bgImageSrc, view
  ]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    
    const observer = new ResizeObserver(() => {
        resetView();
    });
    observer.observe(container);
    
    return () => observer.disconnect();
  }, [resetView]);
  
  useEffect(() => {
    resetView();
  }, [grid, resetView]);

  useEffect(() => {
    if (bgImageSrc) {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.src = bgImageSrc;
      img.onload = () => { imageRef.current = img; drawCanvas(); }
      img.onerror = () => { imageRef.current = null; drawCanvas(); }
    } else {
      imageRef.current = null;
      drawCanvas();
    }
  }, [bgImageSrc, drawCanvas]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);
  
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (!canvasRef.current) return;
    
    const zoomFactor = 1.1;
    const newScale = e.deltaY < 0 ? view.scale * zoomFactor : view.scale / zoomFactor;
    const clampedScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));

    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const mousePoint = { x: (mouseX - view.offset.x) / view.scale, y: (mouseY - view.offset.y) / view.scale };
    
    const newOffsetX = mouseX - mousePoint.x * clampedScale;
    const newOffsetY = mouseY - mousePoint.y * clampedScale;
    
    setView({ scale: clampedScale, offset: { x: newOffsetX, y: newOffsetY } });
  }, [view]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsPanning(true);
    setPanStart({ x: e.clientX, y: e.clientY });
  }, []);

  const handleMouseUp = useCallback(() => setIsPanning(false), []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanning) return;
    const dx = e.clientX - panStart.x;
    const dy = e.clientY - panStart.y;
    setView(v => ({ ...v, offset: { x: v.offset.x + dx, y: v.offset.y + dy } }));
    setPanStart({ x: e.clientX, y: e.clientY });
  }, [isPanning, panStart]);

  const adjustZoom = useCallback((factor: number) => {
     const container = containerRef.current;
     if (!container) return;
     const newScale = view.scale * factor;
     const clampedScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));
     
     const centerPoint = { x: container.clientWidth / 2, y: container.clientHeight / 2 };
     const worldPoint = { x: (centerPoint.x - view.offset.x) / view.scale, y: (centerPoint.y - view.offset.y) / view.scale };
     
     const newOffsetX = centerPoint.x - worldPoint.x * clampedScale;
     const newOffsetY = centerPoint.y - worldPoint.y * clampedScale;
     
     setView({ scale: clampedScale, offset: { x: newOffsetX, y: newOffsetY } });
  }, [view]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full rounded-md overflow-hidden relative shadow-inner ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onMouseMove={handleMouseMove}
    >
      <canvas ref={canvasRef} className="absolute top-0 left-0" />
      <div className="absolute bottom-4 right-4 flex items-center gap-1 bg-gray-900/50 p-1 rounded-lg text-white">
          <button onClick={() => adjustZoom(0.8)} title="Zoom Out" className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-gray-700 transition-colors text-xl">－</button>
          <button onClick={resetView} title="Reset View" className="w-14 h-8 flex items-center justify-center rounded-md hover:bg-gray-700 transition-colors text-sm">Reset</button>
          <button onClick={() => adjustZoom(1.25)} title="Zoom In" className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-gray-700 transition-colors text-xl">＋</button>
      </div>
    </div>
  );
};

export default MazeCanvas;
