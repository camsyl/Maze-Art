
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mask } from '../types';

interface MaskEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (newMask: Mask) => void;
  initialMask: Mask | null;
  backgroundImageSrc: string | null;
}

type Tool = 'brush' | 'eraser';
type BrushShape = 'square' | 'circle';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 20;

const MaskEditorModal: React.FC<MaskEditorModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialMask,
  backgroundImageSrc,
}) => {
  const [mask, setMask] = useState<Mask | null>(null);
  const [tool, setTool] = useState<Tool>('brush');
  const [brushSize, setBrushSize] = useState(10);
  const [brushShape, setBrushShape] = useState<BrushShape>('square');
  const [view, setView] = useState({ scale: 1, offset: { x: 0, y: 0 } });
  
  const [isPanning, setIsPanning] = useState(false);
  const [isPainting, setIsPainting] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [lastPaintPoint, setLastPaintPoint] = useState<{x: number, y: number} | null>(null);
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100 });
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const backgroundImageRef = useRef<HTMLImageElement | null>(null);
  const maskImageCache = useRef<HTMLCanvasElement | null>(null);

  const getMaskDimensions = useCallback(() => {
    if (!mask || mask.length === 0) return { width: 0, height: 0 };
    return { width: mask[0].length, height: mask.length };
  }, [mask]);
  
  const resetView = useCallback((currentMask: Mask | null) => {
    const container = containerRef.current;
    if (!container || !currentMask || currentMask.length === 0) return;

    const maskWidth = currentMask[0].length;
    const maskHeight = currentMask.length;
    const { clientWidth: containerWidth, clientHeight: containerHeight } = container;

    if (maskWidth === 0 || maskHeight === 0 || containerWidth === 0) return;

    const scaleX = containerWidth / maskWidth;
    const scaleY = containerHeight / maskHeight;
    const newScale = Math.min(scaleX, scaleY) * 0.9;
    
    const newOffsetX = (containerWidth - maskWidth * newScale) / 2;
    const newOffsetY = (containerHeight - maskHeight * newScale) / 2;

    setView({ scale: newScale, offset: { x: newOffsetX, y: newOffsetY } });
  }, []);

  // Load background image
  useEffect(() => {
    if (backgroundImageSrc) {
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => {
            backgroundImageRef.current = img;
        };
        img.src = backgroundImageSrc;
    } else {
        backgroundImageRef.current = null;
    }
  }, [backgroundImageSrc]);

  // This effect sets the mask and resets the view when the modal is first opened.
  useEffect(() => {
    if (isOpen && initialMask) {
      const newMask = initialMask.map(row => [...row]);
      setMask(newMask);

      // Poll until the container is rendered, then reset the view.
      const intervalId = setInterval(() => {
        const container = containerRef.current;
        if (container && container.clientWidth > 0) {
          resetView(newMask); // Use the newly created mask
          clearInterval(intervalId);
        }
      }, 50);

      const timeoutId = setTimeout(() => {
        clearInterval(intervalId);
      }, 2000);

      return () => {
        clearInterval(intervalId);
        clearTimeout(timeoutId);
      };
    }
  }, [isOpen, initialMask, resetView]);


  // Pre-render the mask to an offscreen canvas for performance
  useEffect(() => {
    if (!mask) return;
    const { width, height } = getMaskDimensions();
    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = width;
    offscreenCanvas.height = height;
    const offscreenCtx = offscreenCanvas.getContext('2d');
    if (!offscreenCtx) return;

    const imageData = offscreenCtx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const index = (y * width + x) * 4;
            if (mask[y][x]) {
                imageData.data[index] = 0;     // R
                imageData.data[index + 1] = 0; // G
                imageData.data[index + 2] = 0; // B
                imageData.data[index + 3] = 128; // A (50% transparent black)
            }
        }
    }
    offscreenCtx.putImageData(imageData, 0, 0);
    maskImageCache.current = offscreenCanvas;
  }, [mask, getMaskDimensions]);
  
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;

    // Gray background for the editor
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.translate(view.offset.x, view.offset.y);
    ctx.scale(view.scale, view.scale);

    const { width: maskWidth, height: maskHeight } = getMaskDimensions();

    // Draw background image if available
    if (backgroundImageRef.current) {
        ctx.globalAlpha = 0.3;
        ctx.drawImage(backgroundImageRef.current, 0, 0, maskWidth, maskHeight);
        ctx.globalAlpha = 1.0;
    }
    
    // Draw the pre-rendered mask
    if (maskImageCache.current) {
        ctx.drawImage(maskImageCache.current, 0, 0);
    }

    // Draw brush cursor preview
    if(cursorPos.x > 0 && cursorPos.y > 0) {
      const [maskX, maskY] = getMaskCoords(cursorPos.x, cursorPos.y);
      const halfBrush = brushSize / 2;
      ctx.strokeStyle = tool === 'brush' ? 'rgba(0, 255, 0, 0.8)' : 'rgba(255, 0, 0, 0.8)';
      ctx.lineWidth = 1 / view.scale;
      
      if (brushShape === 'circle') {
        ctx.beginPath();
        ctx.arc(maskX, maskY, halfBrush, 0, 2 * Math.PI);
        ctx.stroke();
      } else {
        ctx.strokeRect(maskX - halfBrush, maskY - halfBrush, brushSize, brushSize);
      }
    }
    
    ctx.restore();
  }, [view, getMaskDimensions, tool, brushSize, cursorPos, brushShape]);

  useEffect(() => {
    if (isOpen) {
        draw();
    }
  }, [draw, isOpen, mask]);
  
  const getMaskCoords = (screenX: number, screenY: number): [number, number] => {
    if (!canvasRef.current) return [-1, -1];
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (screenX - rect.left - view.offset.x) / view.scale;
    const y = (screenY - rect.top - view.offset.y) / view.scale;
    return [x, y];
  };

  const applyPaint = useCallback((from: {x:number, y:number}, to: {x:number, y:number}) => {
    if (!mask) return;

    const valueToSet = tool === 'brush';
    const { width, height } = getMaskDimensions();
    const newMask = mask.map(row => [...row]); // Create a mutable copy

    const radius = brushSize / 2;
    const radiusSq = radius * radius;
    
    // Bresenham's line algorithm to draw a line of shapes
    let x0 = Math.floor(from.x); let y0 = Math.floor(from.y);
    const x1 = Math.floor(to.x); const y1 = Math.floor(to.y);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;

    while (true) {
      // Paint the shape at the current point
      const startX = Math.floor(x0 - radius);
      const endX = Math.ceil(x0 + radius);
      const startY = Math.floor(y0 - radius);
      const endY = Math.ceil(y0 + radius);

      for (let py = startY; py <= endY; py++) {
        for (let px = startX; px <= endX; px++) {
            if (py >= 0 && py < height && px >= 0 && px < width) {
                if (brushShape === 'circle') {
                    const distSq = (px - x0)**2 + (py - y0)**2;
                    if (distSq <= radiusSq) {
                        newMask[py][px] = valueToSet;
                    }
                } else { // square
                    newMask[py][px] = valueToSet;
                }
            }
        }
      }

      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }

    setMask(newMask);
  }, [mask, tool, brushSize, brushShape, getMaskDimensions]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 1) { // Middle mouse button
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
      e.preventDefault();
      return;
    }
    if (e.button === 0) { // Left mouse button
      setIsPainting(true);
      const point = { x: e.clientX, y: e.clientY };
      const [maskX, maskY] = getMaskCoords(point.x, point.y);
      applyPaint({x: maskX, y: maskY}, {x: maskX, y: maskY});
      setLastPaintPoint({x: maskX, y: maskY});
    }
  };
  
  const handleMouseMove = (e: React.MouseEvent) => {
    setCursorPos({ x: e.clientX, y: e.clientY });
    if (isPanning) {
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      setView(v => ({ ...v, offset: { x: v.offset.x + dx, y: v.offset.y + dy } }));
      setPanStart({ x: e.clientX, y: e.clientY });
    } else if (isPainting && lastPaintPoint) {
      const [maskX, maskY] = getMaskCoords(e.clientX, e.clientY);
      applyPaint(lastPaintPoint, {x: maskX, y: maskY});
      setLastPaintPoint({x: maskX, y: maskY});
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setIsPainting(false);
    setLastPaintPoint(null);
  };
  
  const handleMouseLeave = () => {
    handleMouseUp();
    setCursorPos({ x: -100, y: -100 });
  };
  
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = 1.1;
    const newScale = e.deltaY < 0 ? view.scale * zoomFactor : view.scale / zoomFactor;
    const clampedScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));
    
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const mousePoint = { x: (mouseX - view.offset.x) / view.scale, y: (mouseY - view.offset.y) / view.scale };
    
    const newOffsetX = mouseX - mousePoint.x * clampedScale;
    const newOffsetY = mouseY - mousePoint.y * clampedScale;

    setView({ scale: clampedScale, offset: { x: newOffsetX, y: newOffsetY } });
  };

  const handleInvert = useCallback(() => {
    setMask(prevMask => {
      if (!prevMask) return null;
      return prevMask.map(row => row.map(cellValue => !cellValue));
    });
  }, []);
  
  const handleSave = () => {
    if (mask) {
      onSave(mask);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4" onContextMenu={(e) => e.preventDefault()}>
      <div className="bg-gray-800 rounded-lg shadow-2xl w-full h-full max-w-6xl max-h-[90vh] flex flex-col text-white">
        {/* Header */}
        <div className="p-4 border-b border-gray-700 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-green-400">Mask Editor</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">&times;</button>
        </div>

        {/* Main Content */}
        <div className="flex-grow flex flex-row overflow-hidden">
          {/* Toolbar */}
          <div className="w-64 p-4 border-r border-gray-700 space-y-6 flex-shrink-0">
            <div>
              <h3 className="text-lg font-semibold mb-2">Tool</h3>
              <div className="flex gap-2">
                <button onClick={() => setTool('brush')} className={`flex-1 py-2 rounded ${tool === 'brush' ? 'bg-green-600' : 'bg-gray-700 hover:bg-gray-600'}`}>Brush</button>
                <button onClick={() => setTool('eraser')} className={`flex-1 py-2 rounded ${tool === 'eraser' ? 'bg-red-600' : 'bg-gray-700 hover:bg-gray-600'}`}>Eraser</button>
              </div>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">Brush Shape</h3>
              <div className="flex gap-2">
                <button onClick={() => setBrushShape('square')} className={`flex-1 py-2 rounded ${brushShape === 'square' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}>Square</button>
                <button onClick={() => setBrushShape('circle')} className={`flex-1 py-2 rounded ${brushShape === 'circle' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}>Circle</button>
              </div>
            </div>
            <div>
              <label htmlFor="brushSize" className="block text-lg font-medium">Brush Size: <span className="font-bold text-green-400">{brushSize}px</span></label>
              <input type="range" id="brushSize" min="1" max="50" value={brushSize} onChange={e => setBrushSize(Number(e.target.value))}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500" />
            </div>
             <div>
               <h3 className="text-lg font-semibold mb-2">Actions</h3>
               <div className="space-y-2">
                  <button onClick={() => resetView(mask)} className="w-full py-2 rounded bg-gray-700 hover:bg-gray-600">Reset View</button>
                  <button onClick={handleInvert} className="w-full py-2 rounded bg-gray-700 hover:bg-gray-600">Invert Mask</button>
               </div>
            </div>
             <p className="text-xs text-gray-400 pt-4">
              - Use mouse wheel to zoom.
              <br/>- Hold middle-mouse and drag to pan.
              <br/>- Left-click to draw.
            </p>
          </div>
          {/* Canvas */}
          <div ref={containerRef} className={`flex-grow bg-gray-700 relative overflow-hidden ${isPanning ? 'cursor-grabbing' : isPainting ? 'cursor-crosshair' : 'cursor-grab'}`}
            onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseLeave} onWheel={handleWheel}
          >
            <canvas ref={canvasRef} />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-700 flex justify-end gap-4">
          <button onClick={onClose} className="py-2 px-6 bg-gray-600 hover:bg-gray-500 rounded-lg font-semibold">Cancel</button>
          <button onClick={handleSave} className="py-2 px-6 bg-green-600 hover:bg-green-700 rounded-lg font-bold">Save Changes</button>
        </div>
      </div>
    </div>
  );
};

export default MaskEditorModal;
