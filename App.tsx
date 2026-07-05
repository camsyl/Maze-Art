

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Mask, Grid, Cell, ExportFormat, ThemeColors, ThemeName, FontDefinition, MarkerOptions, MarkerType, ArrowPosition } from './types';
import { MaskedGrid, GrowingTree, Dijkstra, getEntryExitPoints, RecursiveBacktracker, BinaryTree, AldousBroder, Wilson, HuntAndKill } from './services/mazeService';
import MazeCanvas from './components/MazeCanvas';
import Header from './components/Header';
import Controls from './components/Controls';
import { AppTab, Algorithm, EntryExitPreset } from './types';
import { downloadAsPNG, downloadAsSVG, downloadAsZip } from './services/exportService';
import MaskEditorModal from './components/MaskEditorModal';

interface StartEndPoints {
  start: Cell | null;
  end: Cell | null;
}

const PRESET_THEMES: Record<Exclude<ThemeName, 'Custom'>, ThemeColors> = {
  'Dark': {
    background: '#1f2937',
    walls: '#4ade80',
    solution: '#f87171',
    startMarker: '#38bdf8',
    endMarker: '#facc15',
  },
  'Light': {
    background: '#f3f4f6',
    walls: '#374151',
    solution: '#ef4444',
    startMarker: '#3b82f6',
    endMarker: '#eab308',
  },
  'Blueprint': {
    background: '#0b2d48',
    walls: '#87ceeb',
    solution: '#ffffff',
    startMarker: '#ffffff',
    endMarker: '#ffff00',
  },
  'Synthwave': {
    background: '#26193b',
    walls: '#ff00ff',
    solution: '#00ffff',
    startMarker: '#00ffff',
    endMarker: '#f0f',
  },
  'Forest': {
    background: '#2a402a',
    walls: '#8b4513',
    solution: '#d2b48c',
    startMarker: '#add8e6',
    endMarker: '#ffd700',
  },
};

export const AVAILABLE_FONTS: FontDefinition[] = [
  { name: 'Roboto', family: "'Roboto', sans-serif" },
  { name: 'Anton', family: "'Anton', sans-serif" },
  { name: 'Lobster', family: "'Lobster', cursive" },
  { name: 'Pacifico', family: "'Pacifico', cursive" },
];


const App: React.FC = () => {
  const [mask, setMask] = useState<Mask | null>(null);
  const [grid, setGrid] = useState<Grid | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.IMAGE);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [cellSize, setCellSize] = useState<number>(10);
  const [lastGeneratedMask, setLastGeneratedMask] = useState<Mask | null>(null);
  const [algorithm, setAlgorithm] = useState<Algorithm>(Algorithm.RECURSIVE_BACKTRACKER);
  const [windingFactor, setWindingFactor] = useState(100);
  const [entryExitPreset, setEntryExitPreset] = useState<EntryExitPreset>(EntryExitPreset.TOP_LEFT_BOTTOM_RIGHT);
  const [showSolution, setShowSolution] = useState(true);
  const [solutionPath, setSolutionPath] = useState<Cell[] | null>(null);
  const [startEndPoints, setStartEndPoints] = useState<StartEndPoints>({ start: null, end: null });
  const [granularity, setGranularity] = useState<number>(20);
  const [originalImageSrc, setOriginalImageSrc] = useState<string | null>(null);
  const [isMaskEdited, setIsMaskEdited] = useState<boolean>(false);
  const [showBgImage, setShowBgImage] = useState<boolean>(true);
  const [bgImageOpacity, setBgImageOpacity] = useState<number>(0.2);
  const [exportBgColor, setExportBgColor] = useState<'theme' | 'white' | 'transparent'>('theme');

  // State for filename generation
  const [imageName, setImageName] = useState<string | null>(null);
  const [text, setText] = useState<string>('MAZE');
  const [fontSize, setFontSize] = useState<number>(90);
  const [fontFamily, setFontFamily] = useState<string>(AVAILABLE_FONTS[0].family);

  // Theming state
  const [themeName, setThemeName] = useState<ThemeName>('Dark');
  const [themeColors, setThemeColors] = useState<ThemeColors>(PRESET_THEMES['Dark']);
  
  // Marker state
  const [markerOptions, setMarkerOptions] = useState<MarkerOptions>({
    start: {
      type: MarkerType.CIRCLE,
      size: 1.5,
      padding: 0.5,
      position: ArrowPosition.TOP,
    },
    end: {
      type: MarkerType.CIRCLE,
      size: 1.5,
      padding: 0.5,
      position: ArrowPosition.BOTTOM,
    }
  });
  
  // Mask editor state
  const [isMaskEditorOpen, setIsMaskEditorOpen] = useState(false);

  // Resizable panel state
  const [panelWidth, setPanelWidth] = useState(450);
  const [isLgScreen, setIsLgScreen] = useState(window.innerWidth >= 1024);
  const mainContainerRef = useRef<HTMLElement>(null);
  
  useEffect(() => {
    const checkScreenSize = () => {
        setIsLgScreen(window.innerWidth >= 1024); // Tailwind's 'lg' breakpoint
    };
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);
  
  const handleResizeMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();

      const startX = e.clientX;
      const startWidth = panelWidth;

      const handleMouseMove = (moveEvent: MouseEvent) => {
          const dx = moveEvent.clientX - startX;
          let newWidth = startWidth + dx;

          const minWidth = 350;
          const maxWidth = (mainContainerRef.current?.clientWidth || window.innerWidth) * 0.5;

          if (newWidth < minWidth) newWidth = minWidth;
          if (newWidth > maxWidth) newWidth = maxWidth;

          setPanelWidth(newWidth);
      };

      const handleMouseUp = () => {
          document.removeEventListener('mousemove', handleMouseMove);
          document.removeEventListener('mouseup', handleMouseUp);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
  }, [panelWidth]);

  const handleOpenMaskEditor = () => {
      if (mask) {
        setIsMaskEditorOpen(true);
      } else {
        alert("No mask to edit. Please process an image first.");
      }
  };

  const handleCloseMaskEditor = () => {
      setIsMaskEditorOpen(false);
  };

  const handleSaveMask = (newMask: Mask) => {
      setMask(newMask);
      setLastGeneratedMask(newMask);
      setIsMaskEditorOpen(false);
      setIsMaskEdited(true); // Mark the mask as manually edited
  };

  const handleSetActiveTab = (tab: AppTab) => {
    setActiveTab(tab);
    if (tab === AppTab.TEXT) {
      setFontSize(90);
      setGranularity(2.5); // A good medium default for the new float-based "Path Width"
    } else if (tab === AppTab.IMAGE) {
      setGranularity(20);
    }
  };

  const handleThemeNameChange = (name: ThemeName) => {
    setThemeName(name);
    if (name !== 'Custom') {
      setThemeColors(PRESET_THEMES[name]);
    }
  };

  const handleColorChange = (colorKey: keyof ThemeColors, value: string) => {
    setThemeName('Custom');
    setThemeColors(prev => ({ ...prev, [colorKey]: value }));
  };


  const handleGenerateMaze = useCallback(() => {
    if (!mask || mask.length === 0 || mask[0].length === 0) {
      alert("Please generate a valid mask from an image or text first.");
      return;
    }
    setIsLoading(true);
    setGrid(null);
    setSolutionPath(null);
    setStartEndPoints({ start: null, end: null });

    setTimeout(() => {
      try {
        const maskedGrid = new MaskedGrid(mask);
        
        switch (algorithm) {
            case Algorithm.RECURSIVE_BACKTRACKER:
                RecursiveBacktracker.on(maskedGrid);
                break;
            case Algorithm.BINARY_TREE:
                BinaryTree.on(maskedGrid);
                break;
            case Algorithm.ALDOUS_BRODER:
                AldousBroder.on(maskedGrid);
                break;
            case Algorithm.WILSON:
                Wilson.on(maskedGrid);
                break;
            case Algorithm.HUNT_AND_KILL:
                HuntAndKill.on(maskedGrid);
                break;
            case Algorithm.GROWING_TREE:
            default:
                const selectionMethod = (active: Cell[]): Cell => {
                    if (Math.random() * 100 < windingFactor) {
                      return active[active.length - 1];
                    } else {
                      return active[Math.floor(Math.random() * active.length)];
                    }
                };
                GrowingTree.on(maskedGrid, selectionMethod);
                break;
        }
        
        const { start, end } = getEntryExitPoints(maskedGrid, entryExitPreset);

        if (start && end) {
            const distances = Dijkstra.solve(start);
            const path = distances.pathTo(end);
            setSolutionPath(path);
        } else {
            setSolutionPath(null);
        }

        setGrid(maskedGrid.grid);
        setLastGeneratedMask(mask);
        setStartEndPoints({ start, end });

      } catch (error) {
        console.error("Error generating maze:", error);
        alert("Failed to generate maze. The mask might be invalid (e.g., contains no usable areas).");
      } finally {
        setIsLoading(false);
      }
    }, 50);
  }, [mask, windingFactor, entryExitPreset, algorithm]);
  
  const handleImageSelected = (imageSrc: string | null, imageName: string | null) => {
    setOriginalImageSrc(imageSrc);
    setImageName(imageName);
    setMask(null);
    setLastGeneratedMask(null);
    setGrid(null);
    setSolutionPath(null);
    setStartEndPoints({ start: null, end: null });
    setIsMaskEdited(false);
  };

  const handleMaskUpdateFromImage = (mask: Mask | null) => {
    setMask(mask);
    setLastGeneratedMask(mask);
    setIsMaskEdited(false); // Regenerating from source means it's not "manually edited"
  };


  const handleSetMaskFromText = (mask: Mask | null) => {
    setMask(mask);
    setLastGeneratedMask(mask);
    setOriginalImageSrc(null); // No background image for text mazes
    setIsMaskEdited(false); // Text masks aren't manually edited by default
  }

  const handleDownload = useCallback(async (format: ExportFormat, includeSolution: boolean) => {
    if (!grid || !lastGeneratedMask) {
      alert("Please generate a maze first.");
      return;
    }
    if ((format !== ExportFormat.PNG && format !== ExportFormat.SVG) && !solutionPath) {
      alert("Solution path not available for download.");
      return;
    }
    if (includeSolution && !solutionPath) {
      alert("Solution path not available for download.");
      return;
    }
    
    setIsDownloading(true);

    const sanitize = (str: string) => {
      if (!str) return '';
      return str.replace(/'/g, '').replace(/[^a-z0-9_.-]/gi, '_').replace(/_+/g, '_');
    };

    let baseName = 'maze';

    if (activeTab === AppTab.IMAGE && imageName) {
      const nameWithoutExt = imageName.split('.').slice(0, -1).join('.') || imageName;
      baseName = `image_${sanitize(nameWithoutExt)}`;
    } else if (activeTab === AppTab.TEXT && text) {
      const cleanFontFamily = fontFamily.split(',')[0].trim();
      baseName = `text_${sanitize(text)}_${fontSize}pt_${sanitize(cleanFontFamily)}`;
    }
    
    const g = activeTab === AppTab.TEXT ? `pw${granularity.toFixed(1)}` : `g${granularity}`;

    const details = [
      g,
      sanitize(entryExitPreset),
      sanitize(themeName),
      sanitize(exportBgColor)
    ].join('_');

    const solutionSuffix = includeSolution ? '_solution' : '';
    let finalFilename: string;

    switch (format) {
      case ExportFormat.PNG:
        finalFilename = `${baseName}_${details}${solutionSuffix}.png`.toLowerCase();
        break;
      case ExportFormat.SVG:
        finalFilename = `${baseName}_${details}${solutionSuffix}.svg`.toLowerCase();
        break;
      case ExportFormat.PNG_BUNDLE:
        finalFilename = `${baseName}_${details}_png_bundle.zip`.toLowerCase();
        break;
      case ExportFormat.SVG_BUNDLE:
        finalFilename = `${baseName}_${details}_svg_bundle.zip`.toLowerCase();
        break;
      case ExportFormat.SUPER_BUNDLE:
        finalFilename = `${baseName}_${details}_super_bundle.zip`.toLowerCase();
        break;
    }

    const options = {
      grid,
      mask: lastGeneratedMask,
      cellSize, // Use the real cell size for full quality export
      solutionPath,
      startCell: startEndPoints.start,
      endCell: startEndPoints.end,
      bgImageSrc: originalImageSrc,
      bgImageOpacity,
      includeSolution,
      filename: finalFilename,
      bgColor: exportBgColor,
      themeColors,
      markerOptions,
    };

    try {
      if (format === ExportFormat.PNG) {
        await downloadAsPNG(options);
      } else if (format === ExportFormat.SVG) {
        await downloadAsSVG(options);
      } else if (format === ExportFormat.PNG_BUNDLE) {
        await downloadAsZip(options, 'png');
      } else if (format === ExportFormat.SVG_BUNDLE) {
        await downloadAsZip(options, 'svg');
      } else if (format === ExportFormat.SUPER_BUNDLE) {
        await downloadAsZip(options, 'all');
      }
    } catch (error) {
      console.error("Failed to download maze:", error);
      alert("An error occurred while preparing the download. Please check the console.");
    } finally {
      setIsDownloading(false);
    }
  }, [
      grid, lastGeneratedMask, cellSize, solutionPath, startEndPoints, 
      originalImageSrc, bgImageOpacity, exportBgColor, themeColors, markerOptions,
      activeTab, imageName, text, fontSize, fontFamily, granularity, entryExitPreset, themeName
  ]);

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans flex flex-col h-screen">
      <Header />
      <main ref={mainContainerRef} className="flex-grow flex flex-col lg:flex-row p-4 gap-4 lg:gap-0 overflow-hidden">
        <div 
            className="bg-gray-800 rounded-lg shadow-2xl p-6 flex flex-col overflow-y-auto flex-shrink-0"
            style={isLgScreen ? { width: `${panelWidth}px` } : {}}
        >
          <Controls
            activeTab={activeTab}
            setActiveTab={handleSetActiveTab}
            cellSize={cellSize}
            setCellSize={setCellSize}
            granularity={granularity}
            setGranularity={setGranularity}
            onGenerateMaze={handleGenerateMaze}
            isGenerating={isLoading}
            maskIsSet={!!mask}
            mask={mask}
            algorithm={algorithm}
            setAlgorithm={setAlgorithm}
            windingFactor={windingFactor}
            setWindingFactor={setWindingFactor}
            entryExitPreset={entryExitPreset}
            setEntryExitPreset={setEntryExitPreset}
            showSolution={showSolution}
            setShowSolution={setShowSolution}
            showBgImage={showBgImage}
            setShowBgImage={setShowBgImage}
            bgImageOpacity={bgImageOpacity}
            setBgImageOpacity={setBgImageOpacity}
            isImageMode={!!originalImageSrc}
            originalImageSrc={originalImageSrc}
            isMaskEdited={isMaskEdited}
            // Pass down handlers and state for tab content
            onImageSelected={handleImageSelected}
            onMaskUpdateFromImage={handleMaskUpdateFromImage}
            onMaskChangeFromText={handleSetMaskFromText}
            setIsLoading={setIsLoading}
            onEditMask={handleOpenMaskEditor}
            // Download props
            onDownload={handleDownload}
            isDownloading={isDownloading}
            gridIsSet={!!grid}
            solutionIsSet={!!solutionPath}
            exportBgColor={exportBgColor}
            setExportBgColor={setExportBgColor}
            // Theme props
            themeName={themeName}
            onThemeNameChange={handleThemeNameChange}
            themeColors={themeColors}
            onColorChange={handleColorChange}
            // Text props for filename generation
            text={text}
            setText={setText}
            fontSize={fontSize}
            setFontSize={setFontSize}
            fontFamily={fontFamily}
            setFontFamily={setFontFamily}
            availableFonts={AVAILABLE_FONTS}
            // Marker props
            markerOptions={markerOptions}
            setMarkerOptions={setMarkerOptions}
          />
        </div>

        <div
            className="hidden lg:flex w-2 mx-1 cursor-col-resize flex-shrink-0 items-center justify-center group"
            onMouseDown={handleResizeMouseDown}
        >
            <div className="w-1 h-16 bg-gray-600 rounded-full group-hover:bg-green-500 transition-colors duration-200"></div>
        </div>

        <div className="flex-grow bg-gray-800 rounded-lg shadow-2xl p-4 flex items-center justify-center relative">
          <MazeCanvas 
            grid={grid} 
            cellSize={cellSize} 
            mask={lastGeneratedMask}
            solutionPath={solutionPath}
            showSolution={showSolution}
            startCell={startEndPoints.start}
            endCell={startEndPoints.end}
            bgImageSrc={originalImageSrc}
            showBgImage={showBgImage}
            bgImageOpacity={bgImageOpacity}
            themeColors={themeColors}
            markerOptions={markerOptions}
          />
        </div>
      </main>
      {isMaskEditorOpen && (
          <MaskEditorModal
            isOpen={isMaskEditorOpen}
            onClose={handleCloseMaskEditor}
            onSave={handleSaveMask}
            initialMask={mask}
            backgroundImageSrc={originalImageSrc}
          />
        )}
    </div>
  );
};

export default App;
