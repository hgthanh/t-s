import { HistoryItem } from "../types";

// Helper to generate a consistent filename for the user
const getFilename = (userId: string) => `thazh_search_history_${userId}.json`;

// Helper to generate SHA-1 signature for Cloudinary
async function generateSignature(params: Record<string, string>, apiSecret: string): Promise<string> {
  // 1. Sort parameters by name
  const sortedKeys = Object.keys(params).sort();
  
  // 2. Create string to sign: key=value&key=value
  const stringToSign = sortedKeys.map(key => `${key}=${params[key]}`).join('&') + apiSecret;
  
  // 3. SHA-1 hash
  const enc = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest('SHA-1', enc.encode(stringToSign));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  return hashHex;
}

export const saveToCloudinary = async (
  userId: string,
  history: HistoryItem[],
  cloudName: string,
  uploadPreset: string,
  apiKey?: string,
  apiSecret?: string
): Promise<void> => {
  if (!cloudName) return;

  const filename = getFilename(userId);
  const blob = new Blob([JSON.stringify(history)], { type: 'application/json' });
  const formData = new FormData();
  
  formData.append('file', blob);
  const publicId = filename.replace('.json', '');
  formData.append('public_id', publicId);
  
  // If API Key and Secret are provided, use Signed Upload
  if (apiKey && apiSecret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const paramsToSign = {
      public_id: publicId,
      timestamp: timestamp
    };
    
    const signature = await generateSignature(paramsToSign, apiSecret);
    
    formData.append('api_key', apiKey);
    formData.append('timestamp', timestamp);
    formData.append('signature', signature);
  } else if (uploadPreset) {
    // Fallback to Unsigned Upload
    formData.append('upload_preset', uploadPreset);
  } else {
    console.warn("Missing Cloudinary configuration (Upload Preset or API Key/Secret)");
    return;
  }

  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      console.error("Cloudinary Upload Failed", await response.text());
    }
  } catch (e) {
    console.error("Error saving to Cloudinary", e);
  }
};

export const loadFromCloudinary = async (
  userId: string,
  cloudName: string
): Promise<HistoryItem[]> => {
  if (!cloudName) return [];

  // Construct the URL for the raw file
  const filename = getFilename(userId);
  // Using versioning or timestamp to bypass cache
  const url = `https://res.cloudinary.com/${cloudName}/raw/upload/${filename.replace('.json', '')}?t=${Date.now()}`;

  try {
    const response = await fetch(url);
    if (!response.ok) return [];
    
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.warn("Could not load history from Cloudinary", e);
    return [];
  }
};