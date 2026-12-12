package com.passbox.integration.map;

import java.util.List;

/**
 * MapProvider adapter contract (Bảng 4.7, Mục 5.1.3, FR06, UC06).
 * Note: Radius search & distance filtering are performed by PostgreSQL PostGIS (ST_DWithin).
 * MapProvider is used only for map display, geocoding, and address autocomplete.
 */
public interface MapProvider {

    LatLng geocode(String address);

    List<PlaceSuggestion> autocomplete(String query);

    record LatLng(double lat, double lng) {}

    record PlaceSuggestion(
        String placeId,
        String displayName,
        double lat,
        double lng
    ) {}
}
