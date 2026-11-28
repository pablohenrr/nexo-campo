package com.nexocampo.modules.weather;

import java.nio.charset.StandardCharsets;

final class PortugueseText {

    private PortugueseText() {}

    static String repair(String value) {
        String once = repairOnce(value);
        return once == value ? once : repairOnce(once);
    }

    private static String repairOnce(String value) {
        if (value == null || value.isEmpty() || !mojibake(value) || !latin1(value)) {
            return value;
        }
        String repaired = new String(value.getBytes(StandardCharsets.ISO_8859_1), StandardCharsets.UTF_8);
        if (repaired.indexOf('\uFFFD') >= 0 || repaired.equals(value)) {
            return value;
        }
        return repaired;
    }

    private static boolean mojibake(String value) {
        for (int i = 0; i < value.length() - 1; i++) {
            char current = value.charAt(i);
            char next = value.charAt(i + 1);
            if ((current == '\u00C3' || current == '\u00C2') && next >= '\u0080' && next <= '\u00BF') {
                return true;
            }
        }
        return false;
    }

    private static boolean latin1(String value) {
        for (int i = 0; i < value.length(); i++) {
            if (value.charAt(i) > '\u00FF') {
                return false;
            }
        }
        return true;
    }
}
