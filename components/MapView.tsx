'use client';

import React, { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Circle } from 'react-leaflet';
import L from 'leaflet';
import { LocationInfo } from '@/types';

// Fix for default markers in Leaflet with webpack
// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface MapViewProps {
  locations: LocationInfo[];
}

function MapBounds({ locations }: { locations: LocationInfo[] }) {
  const map = useMap();

  useEffect(() => {
    const validLocations = locations.filter(loc => loc.lat !== undefined && loc.lon !== undefined);
    if (validLocations.length > 0) {
      const bounds = L.latLngBounds(
        validLocations.map(loc => [loc.lat, loc.lon] as [number, number])
      );
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, locations]);

  return null;
}

export default function MapView({ locations }: MapViewProps) {
  const validLocations = locations.filter(loc => loc.lat !== undefined && loc.lon !== undefined);

  if (validLocations.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500">
        No geocoded locations to display
      </div>
    );
  }

  // Center on first location
  const center: [number, number] = [
    validLocations[0].lat!,
    validLocations[0].lon!,
  ];

  return (
    <MapContainer
      center={center}
      zoom={8}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapBounds locations={validLocations} />
      {validLocations.map((loc, idx) => (
        <React.Fragment key={idx}>
          <Marker
            position={[loc.lat!, loc.lon!]}
          >
            <Popup>
              <div className="p-2">
                <strong>{loc.name}</strong>
                {loc.radiusKm && (
                  <div className="text-sm text-gray-600">
                    Radius: {loc.radiusKm} km
                  </div>
                )}
                <br />
                <span className="text-sm text-gray-600">
                  {loc.lat?.toFixed(4)}, {loc.lon?.toFixed(4)}
                </span>
              </div>
            </Popup>
          </Marker>
          {loc.radiusKm && (
            <Circle
              center={[loc.lat!, loc.lon!]}
              radius={loc.radiusKm * 1000} // Convert km to meters
              pathOptions={{
                color: '#3b82f6',
                fillColor: '#3b82f6',
                fillOpacity: 0.1,
                weight: 2,
              }}
            />
          )}
        </React.Fragment>
      ))}
    </MapContainer>
  );
}
