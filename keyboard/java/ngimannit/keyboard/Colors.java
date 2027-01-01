package ngimannit.keyboard;

import android.content.Context;
import android.content.res.Configuration;

final class Colors {
    final int paper, key, special, ink, soft, blue, red, line;
    Colors(Context c) {
        boolean night = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        paper = night ? 0xFF17110E : 0xFFEFE5D1;
        key = night ? 0xFF33281F : 0xFFFFFAF0;
        special = night ? 0xFF231B16 : 0xFFDDCFB5;
        ink = night ? 0xFFF3E9D8 : 0xFF17110E;
        soft = night ? 0xFFC0B09C : 0xFF5F5146;
        blue = night ? 0xFF8DC0EA : 0xFF1B5A8E;
        red = night ? 0xFFC93A2A : 0xFFC22F20;
        line = night ? 0xFF4A3B31 : 0xFFD0BF9F;
    }
}
