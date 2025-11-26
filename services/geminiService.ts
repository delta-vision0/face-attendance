import { GoogleGenAI, Type } from "@google/genai";
import { StudentModel } from "../types";
import { AI_MODEL } from "../constants";

// Helper to check if key is set
export const isGeminiConfigured = () => {
  return !!(GEMINI_API_KEY || process.env.API_KEY);
};

// TEMPORARY: Paste your Gemini API key here for quick local testing.
// WARNING: Do NOT commit your API key to source control. Create a `.env` or use
// environment variables for production. I'll help you switch to a proper
// `.env`/Vite `import.meta.env` setup when you're ready.
export const GEMINI_API_KEY = "AIzaSyB2fFLVACT1YeEF8f_3ZNmjKVKwdVSkW6A"; // <-- paste your key between the quotes

// Helper to strip data:image/png;base64, prefix
const cleanBase64 = (b64: string) => b64.replace(/^data:image\/\w+;base64,/, "");

export interface RecognitionResult {
  matchId: string | null;
  isReal: boolean;
  reason: string;
}

// Helper for delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const identifyStudent = async (
  currentFrameBase64: string,
  candidates: StudentModel[],
  retryCount = 0
): Promise<RecognitionResult> => {
  try {
    const apiKey = GEMINI_API_KEY || process.env.API_KEY;

    if (!apiKey) {
      throw new Error("API Key is missing. Paste it into `GEMINI_API_KEY` or set environment variable API_KEY.");
    }

    const ai = new GoogleGenAI({ apiKey });

    // We send the current frame (TARGET) and a list of registered students (CANDIDATES).
    const parts: any[] = [
      { text: `SECURITY PROTOCOL: FACIAL ATTENDANCE VERIFICATION

Your task is to act as a strict biometric security officer. You must perform two checks on the image labeled 'TARGET':

STEP 1: LIVENESS & ANTI-SPOOFING CHECK
Analyze the 'TARGET' image to ensure it is a real, live human physically present in front of the camera.
- Check for signs of a digital screen (moiré patterns, pixel grids, unnatural glare/reflections).
- Check for signs of a printed photo (flat lighting, lack of depth, paper edges).
- Check for deepfakes or unnatural distortions.
IF any spoofing is suspected, set "isReal" to FALSE and "reason" to "Spoof/Screen detected".

STEP 2: IDENTITY VERIFICATION
ONLY if the image is real, compare the 'TARGET' face against the provided 'CANDIDATE' images.
- Compare facial structure, eye distance, nose shape, and jawline.
- Be STRICT. Do not match if the confidence is low.
- Ignore minor changes like glasses or hairstyle if the core facial features match.
- If a match is found, return the "matchId". If no match, return null.

Return the result purely in JSON format.` },
      { 
        inlineData: { 
          mimeType: "image/jpeg", 
          data: cleanBase64(currentFrameBase64) 
        } 
      },
      { text: "Above is the TARGET (Live Camera Feed). Below are the CANDIDATES:" }
    ];

    // Limit candidates per batch to avoid payload limits. 
    // For large classes, you would ideally use vector embeddings, 
    // but for this standalone version, strict 1-to-N comparison works well.
    const limitedCandidates = candidates.slice(0, 20); 

    limitedCandidates.forEach((student) => {
      parts.push({ text: `CANDIDATE ID: ${student.id} | NAME: ${student.name}` });
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: cleanBase64(student.photoBase64)
        }
      });
    });

    const response = await ai.models.generateContent({
      model: AI_MODEL,
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            matchId: { type: Type.STRING, nullable: true },
            isReal: { type: Type.BOOLEAN, description: "True if the person is real and live. False if it looks like a photo, screen, or fake." },
            reason: { type: Type.STRING, description: "Explanation for the decision (e.g., 'Matched John Doe', 'Screen glare detected', 'No match found')." }
          }
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    return {
      matchId: result.matchId || null,
      isReal: result.isReal ?? true, 
      reason: result.reason || "Processed"
    };

  } catch (error: any) {
    console.error("Gemini Recognition Error:", error);
    
    // Handle Concurrency / Rate Limits (429) & Server Overload (503)
    if (error.message?.includes('429') || error.status === 429 || error.status === 503) {
      if (retryCount < 4) { 
        const waitTime = 1000 * (retryCount + 1) + Math.random() * 500;
        console.warn(`Rate limit hit. Retrying in ${Math.floor(waitTime)}ms...`);
        await delay(waitTime);
        return identifyStudent(currentFrameBase64, candidates, retryCount + 1);
      }
      return { matchId: null, isReal: false, reason: "System busy (Too many requests). Please try again." };
    }

    return { matchId: null, isReal: false, reason: "System Error" };
  }
};