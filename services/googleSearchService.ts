import { SearchResult, SearchSource, SearchTab } from "../types";

export const performGoogleSearch = async (
  query: string, 
  apiKey: string, 
  cx: string,
  tab: SearchTab = 'all'
): Promise<SearchResult> => {
  if (!apiKey || !cx) {
    throw new Error("Missing Google Search Configuration");
  }

  try {
    let url = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${cx}&q=${encodeURIComponent(query)}`;
    
    // Add specific parameters based on tab
    if (tab === 'images') {
      url += `&searchType=image`;
    }
    // Note: The free Custom Search JSON API does not support explicit 'video' or 'news' searchType parameters reliably without CSE configuration.
    // For 'videos' and 'news', we rely on the standard search but the UI will handle the display context.

    const response = await fetch(url);

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "Google Search Failed");
    }

    const data = await response.json();
    
    const sources: SearchSource[] = (data.items || []).map((item: any) => {
      // Try to find a suitable image
      const image = item.link?.match(/\.(jpeg|jpg|gif|png)$/) ? item.link : (
                    item.pagemap?.cse_image?.[0]?.src || 
                    item.pagemap?.og_image?.[0]?.src ||
                    item.pagemap?.cse_thumbnail?.[0]?.src
      );

      return {
        title: item.title,
        uri: item.link,
        snippet: item.snippet,
        displayLink: item.displayLink,
        image: image,
        pagemap: item.pagemap
      };
    });

    const searchTime = data.searchInformation?.searchTime;
    const totalResults = data.searchInformation?.formattedTotalResults;

    return {
      text: sources.length > 0 
        ? `Found ${totalResults || sources.length} results (${searchTime || 0.5} seconds)`
        : "No results found.",
      sources,
      meta: {
        searchTime,
        totalResults
      }
    };

  } catch (error: any) {
    console.error("Google Search API Error:", error);
    throw new Error(error.message || "Failed to perform search");
  }
};