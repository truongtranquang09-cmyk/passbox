package com.passbox.common;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class GeoUtils {

    private static final Pattern POINT_PATTERN = Pattern.compile(
        "POINT\\s*\\(\\s*(-?\\d+(?:\\.\\d+)?)\\s+(-?\\d+(?:\\.\\d+)?)\\s*\\)",
        Pattern.CASE_INSENSITIVE
    );

    private static final double EARTH_RADIUS_METERS = 6_371_000.0;

    private GeoUtils() {
    }

    public record LatLng(double lat, double lng) {
    }

    public static String toEwkt(double lat, double lng) {
        return "SRID=4326;POINT(" + lng + " " + lat + ")";
    }

    public static String toEwkt(LatLng point) {
        if (point == null) {
            return null;
        }
        return toEwkt(point.lat(), point.lng());
    }

    public static LatLng fromWkt(String wkt) {
        if (wkt == null || wkt.isBlank()) {
            return null;
        }
        Matcher matcher = POINT_PATTERN.matcher(wkt);
        if (!matcher.find()) {
            throw new IllegalArgumentException("Invalid POINT WKT: " + wkt);
        }
        double lng = Double.parseDouble(matcher.group(1));
        double lat = Double.parseDouble(matcher.group(2));
        return new LatLng(lat, lng);
    }

    public static double haversineMeters(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
            * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return EARTH_RADIUS_METERS * c;
    }
}
