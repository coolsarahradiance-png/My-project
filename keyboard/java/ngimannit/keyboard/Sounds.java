package ngimannit.keyboard;

import java.text.Normalizer;
import java.util.Arrays;

/** Звуки языка и три записи: русская, транскрипция, монгольская. Таблицы – из src/core/core.js. */
final class Sounds {
    static final int RUSSIAN = 0, IPA = 1, MONGOL = 2;
    static final String[] IPA_OF = {"p", "t", "k", "m", "n", "ŋ", "β", "θ", "ð", "i", "e", "a", "kʼ", "tʼ", "pʼ", "tʰ", "kʰ", "pʰ", "kʷ"};
    static final String[] RUS_OF = {"п", "т", "к", "м", "н", "нг", "в", "с", "з", "и", "э", "а", "къ", "тъ", "пъ", "тх", "кх", "пх", "ку"};
    static final String MON_OF = "ᠫᠲᠺᠮᠨᠩᠪᠰᠵᠢᠧᠠᠷᠴᠯᠼᠻᠹᠾ";
    static final int COUNT = 19, P = 0, T = 1, K = 2, M = 3, N = 4, NG = 5, I = 9, E = 10, A = 11;
    /** Буквы, которые сами по себе звуком не бывают: след опечатки. */
    static final int G = 19, U = 20, H = 21, HARD = 22, OTHER = 23;

    private Sounds() { }

    static boolean vowel(int s) { return s == I || s == E || s == A; }
    static boolean nasal(int s) { return s == M || s == N || s == NG; }
    /** Место у рта: губы, зубы, нёбо; -1 – носовой перед таким звуком не меняется. */
    static int nasalBefore(int s) {
        switch (s) {
            case P: case 14: case 17: return M;
            case T: case 13: case 15: return N;
            case K: case 12: case 16: case 18: return NG;
            default: return -1;
        }
    }
    /** Основа звука: къ, кх, ку → к. */
    static int base(int s) {
        switch (s) {
            case 12: case 16: case 18: return K;
            case 13: case 15: return T;
            case 14: case 17: return P;
            default: return s;
        }
    }
    private static int letter(char c) {
        switch (c) {
            case 'п': case 'p': return P;
            case 'т': case 't': return T;
            case 'к': case 'k': return K;
            case 'м': case 'm': return M;
            case 'н': case 'n': return N;
            case 'ŋ': return NG;
            case 'в': case 'β': return 6;
            case 'с': case 'θ': return 7;
            case 'з': case 'ð': return 8;
            case 'и': case 'i': return I;
            case 'э': case 'е': case 'ё': case 'e': return E;
            case 'а': case 'a': return A;
            case 'г': return G;
            case 'у': case 'ʷ': return U;
            case 'х': case 'ʰ': return H;
            case 'ъ': case 'ь': case 'ʼ': return HARD;
            default:
                int m = MON_OF.indexOf(c);
                return m >= 0 ? m : OTHER;
        }
    }
    /** Буквы → звуки. Лишние буквы не теряются, а остаются «обломками». */
    static int[] read(String text) {
        String t = Normalizer.normalize(text, Normalizer.Form.NFD).replace("\u0301", "");
        t = Normalizer.normalize(t, Normalizer.Form.NFC).toLowerCase(java.util.Locale.ROOT);
        int[] out = new int[t.length()];
        int n = 0;
        for (int i = 0; i < t.length(); i++) {
            int s = letter(t.charAt(i)), was = n > 0 ? out[n - 1] : -1;
            // Дописываем знак только к букве, которая стоит вплотную.
            boolean after = i > 0 && was >= 0 && letter(t.charAt(i - 1)) == was && MON_OF.indexOf(t.charAt(i - 1)) < 0;
            if (after && s == HARD && was <= K) out[n - 1] = was == K ? 12 : was == T ? 13 : 14;
            else if (after && s == H && was <= K) out[n - 1] = was == T ? 15 : was == K ? 16 : 17;
            else if (after && s == U && was == K) out[n - 1] = 18;
            else if (after && s == G && was == N) {
                out[n - 1] = NG;
                // «ннг» – это нг + нг
                if (n > 1 && out[n - 2] == N) out[n - 2] = NG;
            } else out[n++] = s;
        }
        return Arrays.copyOf(out, n);
    }
    static boolean clean(int[] s) {
        for (int x : s) if (x >= COUNT) return false;
        return s.length > 0;
    }
    static String write(int[] s, int script) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length; i++) {
            if (script == MONGOL) b.append(MON_OF.charAt(s[i]));
            else if (script == IPA) b.append(IPA_OF[s[i]]);
            else b.append(s[i] == NG && i + 1 < s.length && s[i + 1] == NG ? "н" : RUS_OF[s[i]]);
        }
        return b.toString();
    }
    static int scriptOf(String word) {
        for (int i = 0; i < word.length(); i++) {
            char c = word.charAt(i);
            if (c >= 0x1800 && c < 0x18B0) return MONGOL;
            if (c >= 0x400 && c < 0x500) return RUSSIAN;
        }
        return IPA;
    }
}
