package com.passbox.testsupport;

import com.passbox.common.GeoUtils;

public final class H2PostgisFunctions {

    private H2PostgisFunctions() {
    }

    public static String stGeogFromText(String ewkt) {
        if (ewkt == null || ewkt.isBlank()) {
            return null;
        }
        GeoUtils.LatLng p = GeoUtils.fromWkt(ewkt);
        return "POINT(" + p.lng() + " " + p.lat() + ")";
    }

    public static String stAsText(String wkt) {
        return wkt;
    }

    public static Double stDistance(String wktA, String wktB) {
        if (wktA == null || wktB == null) {
            return null;
        }
        GeoUtils.LatLng a = GeoUtils.fromWkt(wktA);
        GeoUtils.LatLng b = GeoUtils.fromWkt(wktB);
        return GeoUtils.haversineMeters(a.lat(), a.lng(), b.lat(), b.lng());
    }

    public static Boolean stDWithin(String wktA, String wktB, Double radiusMeters) {
        Double dist = stDistance(wktA, wktB);
        if (dist == null || radiusMeters == null) {
            return false;
        }
        return dist <= radiusMeters;
    }
}
