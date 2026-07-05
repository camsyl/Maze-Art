
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Mask } from '../types';
import { createMaskFromImage } from '../services/maskService';

interface ImageProcessorProps {
  onImageSelected: (imageSrc: string | null, imageName: string | null) => void;
  onMaskUpdate: (mask: Mask | null) => void;
  setIsLoading: (loading: boolean) => void;
  granularity: number;
  onEditMask: () => void;
  maskIsSet: boolean;
  mask: Mask | null;
  originalImageSrc: string | null;
  isMaskEdited: boolean;
}

const ImageProcessor: React.FC<ImageProcessorProps> = ({ 
  onImageSelected, 
  onMaskUpdate, 
  setIsLoading, 
  granularity, 
  onEditMask, 
  maskIsSet, 
  mask, 
  originalImageSrc,
  isMaskEdited
}) => {
  const [imageElement, setImageElement] = useState<HTMLImageElement | null>(null);
  const [threshold, setThreshold] = useState<number>(128);
  const [isInverted, setIsInverted] = useState<boolean>(false);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const silhouetteCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Effect to load the image into an HTMLImageElement whenever the prop src changes
  useEffect(() => {
    if (originalImageSrc) {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.onload = () => setImageElement(img);
      img.onerror = () => setImageElement(null);
      img.src = originalImageSrc;
    } else {
      setImageElement(null);
    }
  }, [originalImageSrc]);

  const drawSilhouettePreview = useCallback((maskToDraw: Mask | null) => {
    const silhouetteCtx = silhouetteCanvasRef.current?.getContext('2d');
    if (silhouetteCtx && silhouetteCanvasRef.current) {
      if (maskToDraw && maskToDraw.length > 0 && maskToDraw[0].length > 0) {
        const maskHeight = maskToDraw.length;
        const maskWidth = maskToDraw[0].length;
        // Keep preview a reasonable size
        const previewCellSize = Math.max(1, Math.floor(200 / maskWidth));
        silhouetteCanvasRef.current.width = maskWidth * previewCellSize;
        silhouetteCanvasRef.current.height = maskHeight * previewCellSize;
        silhouetteCtx.fillStyle = "white";
        silhouetteCtx.fillRect(0, 0, silhouetteCanvasRef.current.width, silhouetteCanvasRef.current.height);
        silhouetteCtx.fillStyle = "black";
        for (let r = 0; r < maskHeight; r++) {
          for (let c = 0; c < maskWidth; c++) {
            if (maskToDraw[r][c]) {
              silhouetteCtx.fillRect(c * previewCellSize, r * previewCellSize, previewCellSize, previewCellSize);
            }
          }
        }
      } else {
        silhouetteCtx.clearRect(0, 0, silhouetteCanvasRef.current.width, silhouetteCanvasRef.current.height);
      }
    }
  }, []);
  
  // Effect to update the preview if the mask is changed from outside (e.g., mask editor)
  useEffect(() => {
    drawSilhouettePreview(mask);
  }, [mask, drawSilhouettePreview]);

  // Effect to draw the original image preview.
  useEffect(() => {
    const originalCtx = originalCanvasRef.current?.getContext('2d');
    if (!originalCtx || !originalCanvasRef.current) return;

    if (imageElement) {
      const previewWidth = 200;
      const scale = previewWidth / imageElement.width;
      const previewHeight = imageElement.height * scale;
      originalCanvasRef.current.width = previewWidth;
      originalCanvasRef.current.height = previewHeight;
      originalCtx.drawImage(imageElement, 0, 0, previewWidth, previewHeight);
    } else {
      originalCtx.clearRect(0, 0, originalCanvasRef.current.width, originalCanvasRef.current.height);
    }
  }, [imageElement]);

  const handleProcessImage = useCallback(() => {
    if (!imageElement || !originalImageSrc) {
      onMaskUpdate(null);
      return;
    }
    
    if (isMaskEdited) {
      const confirmed = window.confirm(
        "Updating the silhouette will discard all your manual mask edits. Are you sure you want to continue?"
      );
      if (!confirmed) {
        return; // User cancelled
      }
    }

    setIsLoading(true);

    // Use a timeout to allow the UI to update to the loading state
    setTimeout(() => {
      try {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = imageElement.width;
        tempCanvas.height = imageElement.height;
        const tempCtx = tempCanvas.getContext('2d');
        if (!tempCtx) {
          setIsLoading(false);
          return;
        }
        tempCtx.drawImage(imageElement, 0, 0);
        const imageData = tempCtx.getImageData(0, 0, imageElement.width, imageElement.height);
        const newMask = createMaskFromImage(imageData, threshold, granularity, isInverted);
        onMaskUpdate(newMask);
      } catch (error) {
        console.error("Error processing image:", error);
        alert("An error occurred while processing the image.");
      } finally {
        setIsLoading(false);
      }
    }, 10);
  }, [granularity, onMaskUpdate, setIsLoading, isInverted, threshold, originalImageSrc, imageElement, isMaskEdited]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const fileName = file.name;

      const reader = new FileReader();
      reader.onload = (event) => {
        const newImageSrc = event.target?.result as string;
        onImageSelected(newImageSrc, fileName);
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerFileSelect = () => fileInputRef.current?.click();

  return (
    <div className="space-y-4">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />
      <button
        onClick={triggerFileSelect}
        className="w-full bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 transition-colors duration-200"
      >
        Select Image
      </button>

      {originalImageSrc && (
        <>
          {isMaskEdited && (
              <div className="p-3 bg-yellow-900/50 border border-yellow-600 rounded-lg text-center text-sm text-yellow-300">
                  <p><strong>Warning:</strong> The mask has been manually edited.</p>
                  <p className="mt-1">Updating the silhouette will discard your changes.</p>
              </div>
          )}

          <div className="space-y-2">
            <label htmlFor="threshold" className="block text-md font-medium text-gray-300">
              Silhouette Threshold: <span className="font-bold text-green-400">{threshold}</span>
            </label>
            <input
              id="threshold"
              type="range"
              min="0"
              max="255"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
            />
          </div>
          <div className="flex items-center justify-between">
            <label htmlFor="invertMask" className="text-md font-medium text-gray-300">
              Invert Mask
            </label>
            <button
              id="invertMask"
              onClick={() => setIsInverted(!isInverted)}
              className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-green-500 ${isInverted ? 'bg-green-600' : 'bg-gray-600'}`}
            >
              <span
                className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform duration-200 ${isInverted ? 'translate-x-6' : 'translate-x-1'}`}
              />
            </button>
          </div>

           <div className="pt-2 space-y-2">
             <button
                onClick={handleProcessImage}
                disabled={!originalImageSrc}
                className="w-full bg-green-600/80 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors duration-200"
              >
                Update Silhouette
              </button>
             <button
                onClick={onEditMask}
                disabled={!maskIsSet}
                className="w-full bg-blue-600/80 text-white font-semibold py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors duration-200"
              >
                Edit Mask
              </button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h3 className="text-center text-sm mb-2 text-gray-400">Original</h3>
              <canvas ref={originalCanvasRef} className="w-full rounded-md bg-gray-700"></canvas>
            </div>
            <div>
              <h3 className="text-center text-sm mb-2 text-gray-400">Silhouette Preview</h3>
              <canvas ref={silhouetteCanvasRef} className="w-full rounded-md bg-white"></canvas>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ImageProcessor;
