import { LocationInfo } from '../../types';
import { getGeocachedLocation, setGeocachedLocation } from '../storage/documents';

// Nominatim OSM geocoding endpoint
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

export async function geocodeLocation(query: string): Promise<{ lat: number; lon: number } | null> {
  // Check cache first
  const cached = await getGeocachedLocation(query);
  if (cached) {
    return cached;
  }

  try {
    const url = `${NOMINATIM_URL}?format=json&q=${encodeURIComponent(query)}&limit=1`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'AmeliaDocumentIntelligence/1.0',
      },
    });

    if (!response.ok) {
      throw new Error(`Geocoding failed: ${response.statusText}`);
    }

    const data = await response.json();

    if (data.length === 0) {
      return null;
    }

    const result = {
      lat: parseFloat(data[0].lat),
      lon: parseFloat(data[0].lon),
    };

    // Cache the result
    await setGeocachedLocation(query, result.lat, result.lon);

    // Rate limit: Nominatim requires 1 second between requests
    await new Promise(resolve => setTimeout(resolve, 1100));

    return result;
  } catch (error: unknown) {
    console.error('Geocoding error:', error);
    return null;
  }
}

export async function geocodeLocations(locations: LocationInfo[]): Promise<LocationInfo[]> {
  const enriched: LocationInfo[] = [];

  for (const loc of locations) {
    // Skip if already has coordinates
    if (loc.lat !== undefined && loc.lon !== undefined) {
      enriched.push(loc);
      continue;
    }

    // Try to geocode
    const coords = await geocodeLocation(loc.name);
    if (coords) {
      enriched.push({
        ...loc,
        lat: coords.lat,
        lon: coords.lon,
        source: 'geocoded',
      });
    } else {
      enriched.push(loc);
    }
  }

  return enriched;
}

// Extract UK grid reference to lat/lon (simplified)
// In production would use proper OSGB36 conversion
export function gridRefToLatLon(gridRef: string): { lat: number; lon: number } | null {
  const match = gridRef.match(/^([A-Z]{2})\s?(\d{3})\s?(\d{3})$/);
  if (!match) return null;

  // This is a simplified approximation - real implementation would use proper conversion
  // For now, return a rough center of UK
  return {
    lat: 54.0,
    lon: -2.0,
  };
}
