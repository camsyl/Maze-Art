
import React, { useEffect, useRef, useCallback } from 'react';
import { Mask, FontDefinition } from '../types';
import { createMaskFromText, scaleDownMask } from '../services/maskService';

interface TextProcessorProps {
  onMaskChange: (mask: Mask | null) => void;
  granularity: number;
  text: string;
  setText: (text: string) => void;
  fontSize: number;
  setFontSize: (size: number) => void;
  fontFamily: string;
  setFontFamily: (family: string) => void;
  availableFonts: FontDefinition[];
}

const TextProcessor: React.FC<TextProcessorProps> = ({ 
  onMaskChange,
  granularity,
  text,
  setText,
  fontSize,
  setFontSize,
  fontFamily,
  setFontFamily,
  availableFonts,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const handleUpdateMask = useCallback(() => {
    // Reduced from 4 to 2 for maximum performance on less powerful computers.
    const UPSCALE_FACTOR = 2;
    
    // 1. Create a super-high-resolution base mask by upscaling the rendering.
    const baseMask = text 
        ? createMaskFromText(text, fontFamily, fontSize, UPSCALE_FACTOR) 
        : null;

    if (!baseMask || baseMask.length === 0 || baseMask[0].length === 0) {
        onMaskChange(null);
        const canvas = previewCanvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) ctx.clearRect(0,0, canvas.width, canvas.height);
            canvas.width = 0;
            canvas.height = 0;
        }
        return;
    }
    
    // 2. Calculate the integer scaling factor based on the user's float input (granularity).
    const scaleDownFactor = Math.max(1, Math.round(granularity * UPSCALE_FACTOR));

    // 3. Scale the mask down to the final size to control path width/complexity.
    const finalMask = scaleDownMask(baseMask, scaleDownFactor);

    onMaskChange(finalMask);

    // 4. Update preview canvas with the final, scaled mask
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const maskHeight = finalMask.length;
    const maskWidth = finalMask[0].length;
    const previewCellSize = 4;
    canvas.width = maskWidth * previewCellSize;
    canvas.height = maskHeight * previewCellSize;

    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'black';
    for (let r = 0; r < maskHeight; r++) {
      for (let c = 0; c < maskWidth; c++) {
        if (finalMask[r][c]) {
          ctx.fillRect(c * previewCellSize, r * previewCellSize, previewCellSize, previewCellSize);
        }
      }
    }
  }, [text, fontSize, fontFamily, granularity, onMaskChange]);
  
  // Clear mask and preview when component mounts and there is no user action yet.
  useEffect(() => {
    onMaskChange(null);
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0,0, canvas.width, canvas.height);
  }, []);


  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="text-input" className="block text-lg font-medium text-gray-300 mb-2">
          Text
        </label>
        <input
          id="text-input"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
        />
      </div>
      <div>
        <label htmlFor="font-family" className="block text-lg font-medium text-gray-300 mb-2">
            Font Style
        </label>
        <select
            id="font-family"
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value)}
            className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
            style={{ fontFamily: fontFamily }}
        >
            {availableFonts.map(font => (
                <option key={font.name} value={font.family} style={{ fontFamily: font.family, fontSize: '1.2rem' }}>
                    {font.name}
                </option>
            ))}
        </select>
      </div>
      <div className="space-y-2">
        <label htmlFor="font-size" className="block text-md font-medium text-gray-300">
          Font Size: <span className="font-bold text-green-400">{fontSize}pt</span>
        </label>
        <input
          id="font-size"
          type="range"
          min="20"
          max="120"
          value={fontSize}
          onChange={(e) => setFontSize(Number(e.target.value))}
          className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
        />
      </div>

       <div className="pt-2">
        <button
          onClick={handleUpdateMask}
          className="w-full bg-green-600/80 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-700 transition-colors duration-200"
          disabled={!text}
        >
          Update Text Mask
        </button>
      </div>
      <div>
        <h3 className="text-center text-sm mb-2 text-gray-400">Text Mask Preview</h3>
        <canvas
            ref={previewCanvasRef}
            className="w-full rounded-md bg-white"
            />
      </div>
    </div>
  );
};

export default TextProcessor;