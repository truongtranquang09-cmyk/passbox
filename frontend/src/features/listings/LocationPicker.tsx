import {
  DEFAULT_MAP_CENTER,
  requestGeolocation,
  setManualLocation,
  useLocationState,
  type LatLng,
} from '@/shared/lib/geo';
import { Button } from '@/shared/ui/Button';
import { MapView, type MapMarker } from '@/shared/ui/MapView';

interface Props {
  /** Điểm đang chọn; mặc định là vị trí dùng chung của phiên (tìm kiếm). */
  value?: LatLng | null;
  onChange?: (pos: LatLng) => void;
  markers?: MapMarker[];
  onMarkerClick?: (id: string) => void;
  className?: string;
}

/**
 * Bản đồ chọn điểm kèm nút "Dùng vị trí hiện tại". Khi bị từ chối quyền định vị,
 * người dùng vẫn chọn được điểm bằng cách bấm lên bản đồ.
 */
export function LocationPicker({ value, onChange, markers, onMarkerClick, className }: Props) {
  const loc = useLocationState();
  const pos = value !== undefined ? value : loc.pos;
  const pick = onChange ?? setManualLocation;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          loading={loc.status === 'locating'}
          onClick={() => requestGeolocation(onChange)}
        >
          Dùng vị trí hiện tại
        </Button>
        {!pos && <span className="text-sm text-slate-600">hoặc bấm lên bản đồ để chọn điểm</span>}
      </div>
      {(loc.status === 'denied' || loc.status === 'unavailable') && (
        <p role="status" className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
          {loc.status === 'denied'
            ? 'Bạn đã từ chối quyền vị trí. Hãy bấm lên bản đồ để chọn điểm.'
            : 'Không lấy được vị trí hiện tại. Hãy bấm lên bản đồ để chọn điểm.'}
        </p>
      )}
      <MapView
        center={pos ?? DEFAULT_MAP_CENTER}
        zoom={pos ? 14 : 12}
        picked={pos}
        onPick={(p) => {
          pick(p);
          onChange?.(p);
        }}
        {...(markers ? { markers } : {})}
        {...(onMarkerClick ? { onMarkerClick } : {})}
        {...(className ? { className } : {})}
      />
    </div>
  );
}
