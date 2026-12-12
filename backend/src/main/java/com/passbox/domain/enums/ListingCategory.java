package com.passbox.domain.enums;

public enum ListingCategory {
    ELECTRONICS,
    COMPUTERS,
    PHONES,
    HOME_APPLIANCES,
    FASHION,
    OTHER;

    public boolean isElectronic() {
        return this == ELECTRONICS || this == COMPUTERS || this == PHONES;
    }
}
