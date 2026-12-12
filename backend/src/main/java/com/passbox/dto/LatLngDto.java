package com.passbox.dto;

import com.passbox.common.GeoUtils;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record LatLngDto(
    @Min(-90) @Max(90) double lat,
    @Min(-180) @Max(180) double lng
) {
    public static LatLngDto fromWkt(String wkt) {
        GeoUtils.LatLng p = GeoUtils.fromWkt(wkt);
        return p == null ? null : new LatLngDto(p.lat(), p.lng());
    }

    public String toEwkt() {
        return GeoUtils.toEwkt(lat, lng);
    }
}
