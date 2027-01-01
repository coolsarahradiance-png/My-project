package ngimannit.keyboard;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.HashSet;
import java.util.Set;

/** Настройки и слова, которые человек оставил как есть. Хранятся только на телефоне. */
final class Prefs {
    static final String FIX = "fix", HINTS = "hints", GLOSS = "gloss", BUZZ = "buzz", SCRIPT = "script", WORDS = "words";
    private final SharedPreferences p;
    Prefs(Context c) { p = c.getSharedPreferences("keyboard", Context.MODE_PRIVATE); }
    boolean on(String k) { return p.getBoolean(k, true); }
    void set(String k, boolean v) { p.edit().putBoolean(k, v).apply(); }
    int script() { return p.getInt(SCRIPT, Sounds.RUSSIAN); }
    void script(int s) { p.edit().putInt(SCRIPT, s).apply(); }
    Set<String> words() { return new HashSet<String>(p.getStringSet(WORDS, new HashSet<String>())); }
    void learn(String w) { Set<String> s = words(); if (s.add(w)) p.edit().putStringSet(WORDS, s).apply(); }
    void forget() { p.edit().remove(WORDS).apply(); }
}
