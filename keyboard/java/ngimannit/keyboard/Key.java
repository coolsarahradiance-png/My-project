package ngimannit.keyboard;

import java.util.ArrayList;
import java.util.List;

/** Клавиши и раскладки. */
final class Key {
    static final int TEXT = 0, SHIFT = 1, DELETE = 2, SYMBOLS = 3, NEXT = 4, SCRIPT = 5, SPACE = 6, ENTER = 7, LETTERS = 8;
    final int type; final String text; final String[] more; final float width;
    float left, top, right, bottom;
    private Key(int type, String text, float width, String... more) { this.type = type; this.text = text; this.width = width; this.more = more; }

    private static List<Key> row(String s) {
        List<Key> r = new ArrayList<Key>();
        // «к:къ,кх,ку» – клавиша и то, что появляется при долгом нажатии.
        for (String k : s.split(" ")) {
            int c = k.length() > 1 ? k.indexOf(':', 1) : -1;
            r.add(c < 0 ? new Key(TEXT, k, 1) : new Key(TEXT, k.substring(0, c), 1, k.substring(c + 1).split("\\|")));
        }
        return r;
    }
    static List<List<Key>> board(int script, boolean symbols) {
        List<List<Key>> b = new ArrayList<List<Key>>();
        if (symbols) {
            b.add(row("1 2 3 4 5 6 7 8 9 0"));
            b.add(row("@ № % & * ( ) « » \""));
            b.add(row("+ - – / : ; ! ? …"));
        } else if (script == Sounds.RUSSIAN) {
            b.add(row("у к:къ|кх|ку н:нг г з х ъ"));
            b.add(row("в а:а\u0301 п:пъ|пх э:э\u0301 нг"));
            List<Key> r = row("с м и:и\u0301 т:тъ|тх ?:!");
            r.add(0, new Key(SHIFT, "", 1));
            b.add(r);
        } else if (script == Sounds.IPA) {
            b.add(row("i:i\u0301 e:e\u0301 a:a\u0301 m n ŋ"));
            b.add(row("p pʼ pʰ t tʼ tʰ"));
            b.add(row("k kʼ kʰ kʷ β θ ð"));
        } else {
            b.add(row("ᠢ ᠧ ᠠ ᠮ ᠨ ᠩ"));
            b.add(row("ᠫ ᠯ ᠹ ᠲ ᠴ ᠼ"));
            b.add(row("ᠺ ᠷ ᠻ ᠾ ᠪ ᠰ ᠵ"));
        }
        b.get(2).add(new Key(DELETE, "", 1.2f));
        List<Key> last = new ArrayList<Key>();
        last.add(new Key(symbols ? LETTERS : SYMBOLS, symbols ? (script == Sounds.RUSSIAN ? "абв" : script == Sounds.IPA ? "ŋβθ" : "ᠠᠪ") : "123", 1.25f));
        last.add(new Key(NEXT, "", 1));
        last.add(new Key(SCRIPT, script == Sounds.RUSSIAN ? "ŋ" : script == Sounds.IPA ? "ᠠ" : "а", 1));
        last.add(new Key(SPACE, "нгиманнит", 3.4f));
        if (script == Sounds.MONGOL) { last.add(new Key(TEXT, "᠂", 0.9f, ",")); last.add(new Key(TEXT, "᠃", 0.9f, ".", "?", "!")); }
        else { last.add(new Key(TEXT, ",", 0.9f, ";", ":", "–")); last.add(new Key(TEXT, ".", 0.9f, "?", "!", "…")); }
        last.add(new Key(ENTER, "", 1.25f));
        b.add(last);
        return b;
    }
}
