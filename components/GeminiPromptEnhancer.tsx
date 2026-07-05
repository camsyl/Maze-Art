

import React, { useState, useEffect } from 'react';
import { enhancePrompt } from '../services/geminiService';

interface GeminiPromptEnhancerProps {
  setIsLoading: (loading: boolean) => void;
}

type StyleOption = 'Realistic' | 'Cartoon' | 'Clipart';
type ColorOption = 'Silhouette' | 'Color';

const RadioButtonSet: React.FC<{
  label: string;
  name: string;
  options: string[];
  selected: string;
  onChange: (value: any) => void;
}> = ({ label, name, options, selected, onChange }) => (
  <div>
    <h3 className="block text-lg font-medium text-gray-300 mb-2">{label}</h3>
    <div className="flex items-center space-x-4">
      {options.map((option) => (
        <div key={option} className="flex items-center">
          <input
            id={`${name}-${option}`}
            name={name}
            type="radio"
            value={option}
            checked={selected === option}
            onChange={() => onChange(option)}
            className="h-4 w-4 text-green-600 bg-gray-700 border-gray-600 focus:ring-green-500 cursor-pointer"
          />
          <label htmlFor={`${name}-${option}`} className="ml-2 block text-sm font-medium text-gray-300 cursor-pointer">
            {option}
          </label>
        </div>
      ))}
    </div>
  </div>
);

const GeminiPromptEnhancer: React.FC<GeminiPromptEnhancerProps> = ({ setIsLoading }) => {
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('gemini-api-key') || '');
  const [userInput, setUserInput] = useState<string>('');
  const [enhancedPrompt, setEnhancedPrompt] = useState<string>('');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [styleOption, setStyleOption] = useState<StyleOption>('Realistic');
  const [colorOption, setColorOption] = useState<ColorOption>('Silhouette');
  
  useEffect(() => {
    localStorage.setItem('gemini-api-key', apiKey);
  }, [apiKey]);
  
  const handleEnhance = async () => {
    if (!userInput) {
      return;
    }
     if (!apiKey) {
      alert("Please enter your Gemini API key to use this feature.");
      return;
    }
    setIsLoading(true);
    setEnhancedPrompt('');
    const result = await enhancePrompt(userInput, styleOption, colorOption, apiKey);
    setEnhancedPrompt(result);
    setIsLoading(false);
  };

  const handleCopy = () => {
    if (enhancedPrompt) {
        navigator.clipboard.writeText(enhancedPrompt).then(() => {
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000); // Reset after 2 seconds
        }, (err) => {
            console.error('Could not copy text: ', err);
            alert('Failed to copy prompt to clipboard.');
        });
    }
  };
  
  return (
    <div className="space-y-4">
      <p className="text-gray-400 text-sm">
        Stuck for an idea? Describe a simple concept, and AI will generate a detailed prompt. Find an image matching the prompt and create your maze!
      </p>
      
      <div>
        <label htmlFor="api-key-input" className="block text-lg font-medium text-gray-300 mb-2">
          Gemini API Key
        </label>
        <input
          id="api-key-input"
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="Enter your API key here"
          className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
        />
        <p className="text-xs text-gray-500 mt-1">Your key is stored locally in your browser. <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline">Get a key here.</a></p>
      </div>

      <div>
        <label htmlFor="idea-input" className="block text-lg font-medium text-gray-300 mb-2">
          Your Idea
        </label>
        <input
          id="idea-input"
          type="text"
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          placeholder="e.g., a lone wolf howling"
          className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg p-2 focus:ring-green-500 focus:border-green-500"
        />
      </div>

      <div className="pt-2 p-3 bg-gray-900/50 rounded-lg">
        <div className="flex flex-row flex-wrap items-start justify-start gap-x-12 gap-y-4">
            <RadioButtonSet
              label="Style"
              name="style-option"
              options={['Realistic', 'Cartoon', 'Clipart']}
              selected={styleOption}
              onChange={setStyleOption}
            />
            <RadioButtonSet
              label="Color Scheme"
              name="color-option"
              options={['Silhouette', 'Color']}
              selected={colorOption}
              onChange={setColorOption}
            />
        </div>
      </div>

      <button
        onClick={handleEnhance}
        disabled={!userInput || !apiKey}
        className="w-full bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors duration-200"
      >
        Enhance with AI
      </button>

      {enhancedPrompt && (
        <div className="space-y-2">
          <div className="flex justify-between items-center mb-1">
            <label className="block text-lg font-medium text-gray-300">
              Enhanced Prompt:
            </label>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 bg-gray-700 text-white font-semibold py-1 px-3 rounded-lg hover:bg-gray-600 disabled:bg-gray-500 transition-colors duration-200 text-sm"
            >
              {isCopied ? (
                  <>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Copied!
                  </>
              ) : (
                  <>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z" />
                          <path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h6a2 2 0 00-2-2H5z" />
                      </svg>
                      Copy
                  </>
              )}
            </button>
          </div>
          <textarea
            readOnly
            value={enhancedPrompt}
            rows={8}
            className="w-full bg-gray-900/50 border border-gray-600 text-gray-300 rounded-lg p-2 text-sm"
          />
        </div>
      )}
    </div>
  );
};

export default GeminiPromptEnhancer;