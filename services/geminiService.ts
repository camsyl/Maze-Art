

import { GoogleGenAI } from "@google/genai";

const model = 'gemini-2.5-flash';

export const enhancePrompt = async (userInput: string, style: string, color: string, apiKey: string): Promise<string> => {
  if (!apiKey) {
    return "API Key not provided. Please enter your Gemini API key in the 'Get Ideas (AI)' tab to use this feature.";
  }
  
  try {
    const ai = new GoogleGenAI({ apiKey });
    
    // Updated system instruction to enforce a white background and focus on the subject.
    const systemInstruction = "You are an AI assistant that creates concise and effective prompts for image generators. You will be given a user's idea and a desired style. Your task is to synthesize this information into a single, clear prompt string. The prompt must focus ONLY on the main subjects from the user's idea. The background must ALWAYS be a plain, solid white background. Do not add any other background elements. The output must be only the prompt string itself, without any extra text, quotation marks, or explanations.";

    let styleAndColorDesc = `in a ${style.toLowerCase()} style`;
    if (color === 'Silhouette') {
      // The background instruction is now in the system prompt.
      styleAndColorDesc += `, as a high-contrast silhouette`;
    } else { // 'Color'
      // Use natural colors by default, unless the user specifically asks for vibrant colors.
      const hasVibrantRequest = /vibrant|colorful/i.test(userInput);
      if (hasVibrantRequest) {
        styleAndColorDesc += `, in full, vibrant color`;
      } else {
        styleAndColorDesc += `, with natural colors`;
      }
    }

    // Combine user input and style description into a clear instruction for the model.
    const generationPrompt = `${userInput}, ${styleAndColorDesc}`;

    const response = await ai.models.generateContent({
      model: model,
      contents: generationPrompt,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.6,
        topP: 0.9,
      }
    });
    
    // Trim the response to ensure a clean prompt is returned.
    return response.text.trim();

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error && error.message.includes('API key not valid')) {
       return "The provided API key is not valid. Please check the key and try again.";
    }
    return `Error enhancing prompt: ${error instanceof Error ? error.message : "An unknown error occurred."}. Check the console for details.`;
  }
};