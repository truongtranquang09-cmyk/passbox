package com.passbox.integration.map;

import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class MockMapProvider implements MapProvider {

    @Override
    public LatLng geocode(String address) {
        return new LatLng(21.0045, 105.8431);
    }

    @Override
    public List<PlaceSuggestion> autocomplete(String query) {
        return List.of(
            new PlaceSuggestion("PLC-BK-01", "15 Ta Quang Buu, Hai Ba Trung, Ha Noi", 21.0045, 105.8431),
            new PlaceSuggestion("PLC-BK-02", "1 Dai Co Viet, Hai Ba Trung, Ha Noi", 21.0072, 105.8425)
        );
    }
}
