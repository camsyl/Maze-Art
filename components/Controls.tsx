

import React, { useState, useEffect } from 'react';
import { AppTab, Algorithm, EntryExitPreset, Mask, ExportFormat, ThemeName, ThemeColors, FontDefinition, MarkerOptions, MarkerType, ArrowPosition, IndividualMarkerOptions } from '../types';
import { Accordion, AccordionItem } from './Accordion';
import ImageProcessor from './ImageProcessor';
import TextProcessor from './TextProcessor';
import GeminiPromptEnhancer from './GeminiPromptEnhancer';

interface ControlsProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  cellSize: number;
  setCellSize: (size: number) => void;
  granularity: number;
  setGranularity: (granularity: number) => void;
  onGenerateMaze: () => void;
  isGenerating: boolean;
  maskIsSet: boolean;
  mask: Mask | null;
  algorithm: Algorithm;
  setAlgorithm: (algo: Algorithm) => void;
  windingFactor: number;
  setWindingFactor: (factor: number) => void;
  entryExitPreset: EntryExitPreset;
  setEntryExitPreset: (preset: EntryExitPreset) => void;
  showSolution: boolean;
  setShowSolution: (show: boolean) => void;
  showBgImage: boolean;
  setShowBgImage: (show: boolean) => void;
  bgImageOpacity: number;
  setBgImageOpacity: (opacity: number) => void;
  isImageMode: boolean;
  originalImageSrc: string | null;
  isMaskEdited: boolean;
  // Props for tab content
  onImageSelected: (imageSrc: string | null, imageName: string | null) => void;
  onMaskUpdateFromImage: (mask: Mask | null) => void;
  onMaskChangeFromText: (mask: Mask | null) => void;
  setIsLoading: (loading: boolean) => void;
  onEditMask: () => void;
  // Download props
  onDownload: (format: ExportFormat, includeSolution: boolean) => void;
  isDownloading: boolean;
  gridIsSet: boolean;
  solutionIsSet: boolean;
  exportBgColor: 'theme' | 'white' | 'transparent';
  setExportBgColor: (color: 'theme' | 'white' | 'transparent') => void;
  // Theme props
  themeName: ThemeName;
  onThemeNameChange: (name: ThemeName) => void;
  themeColors: ThemeColors;
  onColorChange: (colorKey: keyof ThemeColors, value: string) => void;
  // Text props for filename generation
  text: string;
  setText: (text: string) => void;
  fontSize: number;
  setFontSize: (size: number) => void;
  fontFamily: string;
  setFontFamily: (family: string) => void;
  availableFonts: FontDefinition[];
  // Marker Props
  markerOptions: MarkerOptions;
  setMarkerOptions: (options: MarkerOptions) => void;
}

const ALGORITHM_DESCRIPTIONS: Record<Algorithm, string> = {
  [Algorithm.GROWING_TREE]: "A versatile algorithm. The 'Path Style' slider blends between a random walk (like Prim's) and a depth-first search (like Recursive Backtracker).",
  [Algorithm.RECURSIVE_BACKTRACKER]: "Creates mazes with very long, winding passages and few dead-ends. A classic and popular choice.",
  [Algorithm.BINARY_TREE]: "Very fast to generate. Produces mazes with a strong diagonal bias towards one corner.",
  [Algorithm.ALDOUS_BRODER]: "Produces a 'perfect' maze with a completely uniform and unbiased texture. Can be slow on large mazes.",
  [Algorithm.WILSON]: "Also creates a perfect, unbiased maze like Aldous-Broder, but is generally faster. The resulting texture is subtly different.",
  [Algorithm.HUNT_AND_KILL]: "Creates more organic, river-like patterns with fewer long corridors than Recursive Backtracker but more intricate sections."
};

const Button: React.FC<React.PropsWithChildren<React.ButtonHTMLAttributes<HTMLButtonElement>>> = ({ children, ...props }) => (
  <button
    className="w-full bg-green-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-green-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors duration-200 shadow-lg"
    {...props}
  >
    {children}
  </button>
);

const SecondaryButton: React.FC<React.PropsWithChildren<React.ButtonHTMLAttributes<HTMLButtonElement>>> = ({ children, ...props }) => (
  <button
    className="flex-1 bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors duration-200 text-sm"
    {...props}
  >
    {children}
  </button>
);

const TabButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-green-500 ${
      active ? 'bg-green-600 text-white shadow-md' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
    }`}
  >
    {children}
  </button>
);

const ColorInput: React.FC<{ label: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }> = ({ label, value, onChange }) => (
  <div className="flex items-center justify-between">
    <label className="text-md font-medium text-gray-300">{label}</label>
    <input
      type="color"
      value={value}
      onChange={onChange}
      className="w-10 h-8 p-1 bg-gray-700 border border-gray-600 rounded-md cursor-pointer"
    />
  </div>
);

interface MarkerControlBlockProps {
  title: string;
  options: IndividualMarkerOptions;
  onChange: (newOptions: IndividualMarkerOptions) => void;
}

const MarkerControlBlock: React.FC<MarkerControlBlockProps> = ({ title, options, onChange }) => (
  <div className="space-y-4 pt-4 border-t border-gray-700/50">
      <h4 className="text-lg font-semibold text-gray-300">{title}</h4>
      <div>
        <label htmlFor={`${title}-marker-type`} className="block text-md font-medium text-gray-300 mb-2">
          Marker Style
        </label>
        <select
          id={`${title}-marker-type`}
          value={options.type}
          onChange={e => onChange({ ...options, type: e.target.value as MarkerType })}
          className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
        >
          <option value={MarkerType.CIRCLE}>Circle</option>
          <option value={MarkerType.ARROW}>Arrow</option>
        </select>
      </div>
      <div>
        <label htmlFor={`${title}-marker-size`} className="block text-md font-medium text-gray-300">
          Marker Size: <span className="font-bold text-green-400">{(options.size * 100).toFixed(0)}%</span>
        </label>
        <input
          id={`${title}-marker-size`}
          type="range"
          min="0.5"
          max="3.0"
          step="0.1"
          value={options.size}
          onChange={e => onChange({ ...options, size: Number(e.target.value) })}
          className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
        />
      </div>
       {options.type === MarkerType.ARROW && (
        <div className="space-y-4 pt-3 mt-3 border-t border-gray-600">
          <h5 className="text-md font-semibold text-gray-300">Arrow Options</h5>
          <div>
            <label htmlFor={`${title}-arrow-padding`} className="block text-md font-medium text-gray-300">
              Distance from Maze: <span className="font-bold text-green-400">{options.padding.toFixed(1)}</span>
            </label>
            <input
              id={`${title}-arrow-padding`}
              type="range"
              min="-2.0"
              max="2.0"
              step="0.1"
              value={options.padding}
              onChange={e => onChange({ ...options, padding: Number(e.target.value) })}
              className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
            />
          </div>
          <div>
              <label htmlFor={`${title}-arrow-pos`} className="block text-md font-medium text-gray-300 mb-2">
                  Arrow Position
              </label>
              <select
                  id={`${title}-arrow-pos`}
                  value={options.position}
                  onChange={e => onChange({ ...options, position: e.target.value as ArrowPosition })}
                  className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
              >
                  {Object.values(ArrowPosition).map(pos => <option key={`${title}-${pos}`} value={pos}>{pos.charAt(0).toUpperCase() + pos.slice(1)}</option>)}
              </select>
          </div>
        </div>
      )}
  </div>
);


const Controls: React.FC<ControlsProps> = ({
  activeTab, setActiveTab, cellSize, setCellSize, granularity, setGranularity,
  onGenerateMaze, isGenerating, maskIsSet, mask, algorithm, setAlgorithm,
  windingFactor, setWindingFactor, entryExitPreset, setEntryExitPreset,
  showSolution, setShowSolution, showBgImage, setShowBgImage,
  bgImageOpacity, setBgImageOpacity, isImageMode, originalImageSrc, isMaskEdited,
  onImageSelected, onMaskUpdateFromImage, onMaskChangeFromText, setIsLoading, onEditMask,
  onDownload, isDownloading, gridIsSet, solutionIsSet, exportBgColor, setExportBgColor,
  themeName, onThemeNameChange, themeColors, onColorChange,
  text, setText, fontSize, setFontSize, fontFamily, setFontFamily, availableFonts,
  markerOptions, setMarkerOptions
}) => {

  const [localMarkerOptions, setLocalMarkerOptions] = useState<MarkerOptions>(markerOptions);
  const [isInfoHovered, setIsInfoHovered] = useState(false);
  const isTextMode = activeTab === AppTab.TEXT;

  useEffect(() => {
    setLocalMarkerOptions(markerOptions);
  }, [markerOptions]);
  
  const handleUpdateMarkers = () => {
    setMarkerOptions(localMarkerOptions);
  };
  
  const renderActiveTabContent = () => {
    switch (activeTab) {
      case AppTab.IMAGE:
        return <ImageProcessor 
                  onImageSelected={onImageSelected}
                  onMaskUpdate={onMaskUpdateFromImage}
                  setIsLoading={setIsLoading} 
                  granularity={granularity} 
                  onEditMask={onEditMask}
                  maskIsSet={maskIsSet}
                  mask={mask}
                  originalImageSrc={originalImageSrc}
                  isMaskEdited={isMaskEdited}
                />;
      case AppTab.TEXT:
        return <TextProcessor 
                onMaskChange={onMaskChangeFromText} 
                granularity={granularity}
                text={text}
                setText={setText}
                fontSize={fontSize}
                setFontSize={setFontSize}
                fontFamily={fontFamily}
                setFontFamily={setFontFamily}
                availableFonts={availableFonts}
              />;
      case AppTab.IDEAS:
        return <GeminiPromptEnhancer setIsLoading={setIsLoading} />;
      default:
        return null;
    }
  };

  const downloadButtonDisabled = isDownloading || !gridIsSet;
  const solutionButtonDisabled = downloadButtonDisabled || !solutionIsSet;
  const downloadingText = isDownloading ? '...' : 'With Solution';

  return (
    <div className="flex flex-col h-full">
      <div className="flex-grow overflow-y-auto pr-2">
        <Accordion>
          <AccordionItem title="Input Source" defaultOpen>
            <div className="flex flex-col gap-4">
              <div className="flex bg-gray-900/50 p-1 rounded-lg">
                {(Object.values(AppTab)).map(tab => (
                  <TabButton key={tab} active={activeTab === tab} onClick={() => setActiveTab(tab)}>
                    {tab}
                  </TabButton>
                ))}
              </div>
              {renderActiveTabContent()}
            </div>
          </AccordionItem>

          <AccordionItem title="Maze Generation" defaultOpen>
            <div className="space-y-4">
              <div>
                <label htmlFor="granularity" className="block text-lg font-medium text-gray-300">
                  {isTextMode ? 'Path Width: ' : 'Maze Granularity: '}
                  <span className="font-bold text-green-400">{isTextMode ? granularity.toFixed(2) : granularity}{isTextMode ? '' : 'px'}</span>
                </label>
                <input
                  id="granularity"
                  type="range"
                  min={isTextMode ? "1" : "1"}
                  max={isTextMode ? "10" : "60"}
                  step={isTextMode ? "0.25" : "1"}
                  value={granularity}
                  onChange={(e) => setGranularity(Number(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
                />
                {isTextMode ? (
                  <>
                    <div className="flex justify-between text-xs text-gray-400 mt-1 px-1 font-medium">
                      <span>Insane / Fine Detail</span>
                      <span>Easy / Coarse Detail</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Controls maze complexity. Smaller values create narrower, more intricate paths.</p>
                  </>
                ) : (
                  <p className="text-xs text-gray-500 mt-1">Controls maze complexity. Higher values create a simpler maze with wider paths.</p>
                )}
              </div>

              <div className="relative">
                <div 
                  className="flex items-center gap-2 mb-2"
                  onMouseEnter={() => setIsInfoHovered(true)}
                  onMouseLeave={() => setIsInfoHovered(false)}
                >
                  <label htmlFor="algorithm" className="block text-lg font-medium text-gray-300">
                      Algorithm
                  </label>
                  <div className="w-5 h-5 flex items-center justify-center bg-gray-600 rounded-full text-sm text-white cursor-help">i</div>
                </div>
                {isInfoHovered && (
                  <div className="absolute left-0 bottom-full mb-2 w-full bg-gray-900 border border-green-500 text-white text-sm rounded-lg p-3 z-10 shadow-lg">
                    {ALGORITHM_DESCRIPTIONS[algorithm]}
                  </div>
                )}
                <select
                    id="algorithm"
                    value={algorithm}
                    onChange={e => setAlgorithm(e.target.value as Algorithm)}
                    className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
                >
                    {Object.values(Algorithm).map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>

              {algorithm === Algorithm.GROWING_TREE && (
                <div>
                  <label htmlFor="pathStyle" className="block text-lg font-medium text-gray-300">
                    Path Style (Growing Tree)
                  </label>
                  <input
                    id="pathStyle"
                    type="range"
                    min="0"
                    max="100"
                    value={windingFactor}
                    onChange={(e) => setWindingFactor(Number(e.target.value))}
                    className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
                    aria-label="Path Style"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1 px-1">
                      <span>More Branches</span>
                      <span>Longer Corridors</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">Controls the character of the 'Growing Tree' algorithm. Regenerate the maze to see changes.</p>
                </div>
              )}

              <div>
                <label htmlFor="entryExit" className="block text-lg font-medium text-gray-300 mb-2">
                    Entry & Exit
                </label>
                <select
                    id="entryExit"
                    value={entryExitPreset}
                    onChange={e => setEntryExitPreset(e.target.value as EntryExitPreset)}
                    className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
                >
                    {Object.values(EntryExitPreset).map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
          </AccordionItem>
          
          <AccordionItem title="Display & Appearance">
            <div className="space-y-6">
              <div>
                <label htmlFor="cellSize" className="block text-lg font-medium text-gray-300">
                  Cell Size: <span className="font-bold text-green-400">{cellSize}px</span>
                </label>
                <input
                  id="cellSize"
                  type="range"
                  min="5"
                  max="25"
                  value={cellSize}
                  onChange={(e) => setCellSize(Number(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="showSolution" className="text-lg font-medium text-gray-300">
                  Show Solution
                </label>
                <button
                  id="showSolution"
                  onClick={() => setShowSolution(!showSolution)}
                  className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-green-500 ${showSolution ? 'bg-green-600' : 'bg-gray-600'}`}
                >
                  <span
                    className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform duration-200 ${showSolution ? 'translate-x-6' : 'translate-x-1'}`}
                  />
                </button>
              </div>

              <div className="space-y-4 pt-4 border-t border-gray-700/50">
                <h3 className="text-lg font-semibold text-gray-300">Color Theme</h3>
                 <select
                    id="themeName"
                    value={themeName}
                    onChange={e => onThemeNameChange(e.target.value as ThemeName)}
                    className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
                >
                    {(['Dark', 'Light', 'Blueprint', 'Synthwave', 'Forest', 'Custom'] as ThemeName[]).map(name => 
                        <option key={name} value={name}>{name}</option>
                    )}
                </select>
                <div className="space-y-3 p-3 bg-gray-900/50 rounded-lg">
                    <ColorInput label="Background" value={themeColors.background} onChange={e => onColorChange('background', e.target.value)} />
                    <ColorInput label="Walls" value={themeColors.walls} onChange={e => onColorChange('walls', e.target.value)} />
                    <ColorInput label="Solution" value={themeColors.solution} onChange={e => onColorChange('solution', e.target.value)} />
                    <ColorInput label="Start Marker" value={themeColors.startMarker} onChange={e => onColorChange('startMarker', e.target.value)} />
                    <ColorInput label="End Marker" value={themeColors.endMarker} onChange={e => onColorChange('endMarker', e.target.value)} />
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-gray-700/50">
                <h3 className="text-xl font-semibold text-gray-200 mb-3">Start/End Markers</h3>
                <div className="p-4 bg-gray-900/50 rounded-lg space-y-6">
                  <MarkerControlBlock 
                    title="Start Marker"
                    options={localMarkerOptions.start}
                    onChange={(newOpts) => setLocalMarkerOptions(prev => ({...prev, start: newOpts}))}
                  />
                  <MarkerControlBlock 
                    title="End Marker"
                    options={localMarkerOptions.end}
                    onChange={(newOpts) => setLocalMarkerOptions(prev => ({...prev, end: newOpts}))}
                  />
                  <div className="pt-4">
                    <button
                      onClick={handleUpdateMarkers}
                      className="w-full bg-green-600/80 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-700 transition-colors duration-200"
                    >
                      Update Markers
                    </button>
                  </div>
                </div>
              </div>


              <div className={`space-y-4 pt-4 border-t border-gray-700/50 ${!isImageMode ? 'opacity-50' : ''}`}>
                <h3 className="text-lg font-semibold text-gray-300">Background Image</h3>
                <div className="flex items-center justify-between">
                  <label htmlFor="showBgImage" className={`font-medium ${isImageMode ? 'text-gray-300' : 'text-gray-500'}`}>
                    Show Image
                  </label>
                  <button
                    id="showBgImage"
                    onClick={() => setShowBgImage(!showBgImage)}
                    disabled={!isImageMode}
                    className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-green-500 ${showBgImage && isImageMode ? 'bg-green-600' : 'bg-gray-600'}`}
                  >
                    <span
                      className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform duration-200 ${(showBgImage && isImageMode) ? 'translate-x-6' : 'translate-x-1'}`}
                    />
                  </button>
                </div>
                <div>
                  <label htmlFor="bgOpacity" className={`block font-medium ${isImageMode ? 'text-gray-300' : 'text-gray-500'}`}>
                    Opacity: <span className="font-bold text-green-400">{Math.round(bgImageOpacity*100)}%</span>
                  </label>
                  <input
                    id="bgOpacity"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    disabled={!isImageMode}
                    value={bgImageOpacity}
                    onChange={(e) => setBgImageOpacity(Number(e.target.value))}
                    className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
                  />
                </div>
              </div>
            </div>
          </AccordionItem>

          <AccordionItem title="Export Maze">
            <div className="space-y-4">
               <div>
                <label htmlFor="exportBg" className="block text-lg font-medium text-gray-300 mb-2">
                    Background Color
                </label>
                <select
                    id="exportBg"
                    value={exportBgColor}
                    onChange={e => setExportBgColor(e.target.value as 'theme' | 'white' | 'transparent')}
                    className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
                >
                    <option value="theme">Theme (Default)</option>
                    <option value="white">White</option>
                    <option value="transparent">Transparent</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Select the background for the exported file. 'Theme' uses the current view.
                </p>
              </div>
              <div className="p-3 bg-gray-900/50 rounded-lg">
                <h4 className="text-lg font-medium text-gray-300 mb-2">PNG Image</h4>
                <div className="flex gap-2">
                  <SecondaryButton onClick={() => onDownload(ExportFormat.PNG, false)} disabled={downloadButtonDisabled}>
                    {isDownloading ? '...' : 'Maze Only'}
                  </SecondaryButton>
                  <SecondaryButton onClick={() => onDownload(ExportFormat.PNG, true)} disabled={solutionButtonDisabled}>
                    {downloadingText}
                  </SecondaryButton>
                </div>
              </div>
              <div className="p-3 bg-gray-900/50 rounded-lg">
                <h4 className="text-lg font-medium text-gray-300 mb-2">SVG (Vector)</h4>
                <div className="flex gap-2">
                  <SecondaryButton onClick={() => onDownload(ExportFormat.SVG, false)} disabled={downloadButtonDisabled}>
                    {isDownloading ? '...' : 'Maze Only'}
                  </SecondaryButton>
                  <SecondaryButton onClick={() => onDownload(ExportFormat.SVG, true)} disabled={solutionButtonDisabled}>
                    {downloadingText}
                  </SecondaryButton>
                </div>
              </div>
              <div className="p-3 bg-gray-900/50 rounded-lg">
                <h4 className="text-lg font-medium text-gray-300 mb-2">Download Bundle (ZIP)</h4>
                 <div className="flex gap-2">
                  <SecondaryButton onClick={() => onDownload(ExportFormat.PNG_BUNDLE, false)} disabled={solutionButtonDisabled}>
                    {isDownloading ? '...' : 'PNG Bundle'}
                  </SecondaryButton>
                  <SecondaryButton onClick={() => onDownload(ExportFormat.SVG_BUNDLE, false)} disabled={solutionButtonDisabled}>
                    {isDownloading ? '...' : 'SVG Bundle'}
                  </SecondaryButton>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                    Downloads a ZIP file containing both the maze-only and solution files.
                </p>
              </div>
               <div className="p-3 bg-gray-900/50 rounded-lg">
                <h4 className="text-lg font-medium text-gray-300 mb-2">Download Super Bundle (ZIP)</h4>
                 <div className="flex gap-2">
                  <SecondaryButton onClick={() => onDownload(ExportFormat.SUPER_BUNDLE, false)} disabled={solutionButtonDisabled}>
                    {isDownloading ? '...' : 'All (PNGs & SVGs)'}
                  </SecondaryButton>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                    Downloads a single ZIP with PNG and SVG versions of the maze and solution.
                </p>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Note: Background images are only embedded when 'Theme' background is selected for export.
              </p>
            </div>
          </AccordionItem>

        </Accordion>
      </div>
      
      <div className="flex-shrink-0 pt-6">
        <Button onClick={onGenerateMaze} disabled={isGenerating || !maskIsSet}>
          {isGenerating ? 'Generating...' : 'Generate Maze'}
        </Button>
      </div>
    </div>
  );
};

export default Controls;