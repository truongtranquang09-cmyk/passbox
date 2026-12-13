import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  kind?: 'listing' | 'hub';
  selected?: boolean;
}

interface MapViewProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  onMarkerClick?: (id: string) => void;
  /** Cho phép chọn một điểm trên bản đồ (ghim vị trí, chọn điểm khi bị từ chối geolocation). */
  onPick?: (pos: { lat: number; lng: number }) => void;
  picked?: { lat: number; lng: number } | null;
  className?: string;
}

/** MapContainer chỉ đọc `center` lần đầu, nên cần tự dời bản đồ khi tâm đổi. */
function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng]);
  }, [map, lat, lng]);
  return null;
}

const FALLBACK_CENTER = { lat: 21.0054, lng: 105.8433 };

/** Tọa độ sai (NaN, ngoài phạm vi) làm Leaflet ném lỗi và sập cả màn hình, nên bỏ qua thay vì vẽ. */
export function isValidCoord(
  p: { lat: number; lng: number } | null | undefined,
): p is { lat: number; lng: number } {
  return (
    !!p &&
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lng) <= 180
  );
}

function PickHandler({ onPick }: { onPick: (p: { lat: number; lng: number }) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

export function MapView({
  center: centerProp,
  zoom = 14,
  markers = [],
  onMarkerClick,
  onPick,
  picked,
  className,
}: MapViewProps) {
  const center = isValidCoord(centerProp) ? centerProp : FALLBACK_CENTER;
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={zoom}
      // `isolate` giữ các lớp z-index của Leaflet (đến 1000) nằm dưới thanh điều hướng và hộp thoại.
      className={`isolate ${className ?? 'h-72 w-full rounded-xl'}`}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Recenter lat={center.lat} lng={center.lng} />
      {onPick && <PickHandler onPick={onPick} />}
      {markers.filter(isValidCoord).map((m) => (
        <CircleMarker
          key={m.id}
          center={[m.lat, m.lng]}
          radius={m.selected ? 13 : 9}
          pathOptions={{
            color: m.selected ? '#b45309' : m.kind === 'hub' ? '#0369a1' : '#059669',
            fillOpacity: 0.8,
          }}
          eventHandlers={{ click: () => onMarkerClick?.(m.id) }}
        >
          <Popup>{m.label}</Popup>
        </CircleMarker>
      ))}
      {isValidCoord(picked) && (
        <CircleMarker
          center={[picked.lat, picked.lng]}
          radius={10}
          pathOptions={{ color: '#dc2626' }}
        />
      )}
    </MapContainer>
  );
}
