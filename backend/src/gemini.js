import { GoogleGenAI } from '@google/genai';

export const createGemini = ({ apiKey, model }) => {
  if (!apiKey) return null;
  const ai = new GoogleGenAI({ apiKey });
  return ({ system, prompt, schema, timeoutMs = 4000 }) => ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction: system,
      abortSignal: AbortSignal.timeout(timeoutMs),
      ...(schema && { responseMimeType: 'application/json', responseJsonSchema: schema }),
    },
  });
};
