import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useUI } from '../context/UIContext';

interface HospitalMapProps {
  hospitalName: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

export function HospitalMap({ hospitalName, address, city, lat, lng }: HospitalMapProps) {
  const { mapsQuotaExceeded } = useUI();
  const [infoOpen, setInfoOpen] = useState(true);
  const position = { lat, lng };
  const externalMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;

  if (!MAPS_API_KEY || mapsQuotaExceeded) {
    return (
      <div className="flex h-[380px] flex-col items-center justify-center rounded-xl border border-line-200 bg-surface-50 p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-clinical-50 text-clinical-700">
          <MapPin className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="mt-4 font-display text-base font-semibold text-ink-900">{hospitalName}</h3>
        <p className="mt-1.5 max-w-sm text-sm text-ink-600">{address}</p>
        <p className="text-sm text-ink-500">{city}</p>
        <a
          href={externalMapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line-200 bg-white px-4 py-2 text-sm font-medium text-clinical-700 hover:bg-clinical-50"
        >
          <span>Open Campus Location in Google Maps</span>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-[380px] w-full overflow-hidden rounded-xl border border-line-200 bg-surface-100">
        <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']} language="en" region="IN">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={position}
            defaultZoom={14}
            gestureHandling="cooperative"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="h-full w-full"
          >
            <AdvancedMarker
              position={position}
              title={hospitalName}
              onClick={() => setInfoOpen((prev) => !prev)}
            >
              <Pin background="#0B5ED7" borderColor="#073B8A" glyphColor="#FFFFFF" />
            </AdvancedMarker>

            {infoOpen && (
              <InfoWindow position={position} onCloseClick={() => setInfoOpen(false)}>
                <div className="max-w-[230px] p-1 font-sans">
                  <p className="text-sm font-semibold text-ink-900">{hospitalName}</p>
                  <p className="mt-0.5 text-xs leading-snug text-ink-600">{address}</p>
                  <p className="text-xs text-ink-500">{city}</p>
                  <a
                    href={externalMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-clinical-700 hover:underline"
                  >
                    <span>View in Google Maps</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>
      <p className="text-xs text-ink-500">
        Map shows general campus location for routine visitor orientation only—never rely on map routing for medical emergencies.
      </p>
    </div>
  );
}
