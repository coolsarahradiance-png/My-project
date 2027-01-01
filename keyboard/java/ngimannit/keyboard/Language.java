package ngimannit.keyboard;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Знает слова и правила склейки частей (как src/core/core.js) и по ним ищет ближайшее правильное слово.
 * Идём по дереву корней, приклеиваем части по порядку мест и всё время считаем, насколько далеко ушли от набранного.
 */
final class Language {
    static final class Word {
        final int[] sounds; String gloss; final float cost; float score, chain;
        Word(int[] sounds, String gloss, float cost, float score) { this.sounds = sounds; this.gloss = gloss; this.cost = cost; this.score = score; }
    }
    private static final class Part {
        final String id; final int[] s; final String gloss; final float rare;
        Part(String id, String gloss, float rare) { this.id = id; this.s = Sounds.read(id); this.gloss = gloss; this.rare = rare; }
    }
    private static final class Root {
        int[] s; String gloss; float rare; boolean verb, often;
        /** Для неправильных форм: с какого места продолжать и какие части могут идти первыми. */
        int from; Set<String> only, never; boolean timed, who, order, irregular;
        Root next;
    }
    /** Вес редкости против расстояния и запас уверенности подобраны измерением, см. test/LanguageTest. */
    static float RARITY = 0.5f, SURE = 1.2f;
    private static final float FAR = 4f;

    private final List<Part[]> verb = new ArrayList<Part[]>(), noun = new ArrayList<Part[]>();
    private final List<Part> derive = new ArrayList<Part>();
    private int[] child = new int[Sounds.COUNT * 4096];
    private Root[] ends = new Root[4096];
    private int nodes = 1;
    private final Set<String> dictionary = new HashSet<String>();
    private final Map<String, Integer> forms = new HashMap<String, Integer>();
    /** Для дописывания: звуки и то, как часто слово встречается в курсе. */
    private final List<int[]> endings = new ArrayList<int[]>();
    private final List<Float> endingRare = new ArrayList<Float>();
    private float total = 1;

    Language(InputStream in) throws IOException {
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
        List<List<Part>> v = new ArrayList<List<Part>>(), n = new ArrayList<List<Part>>();
        List<String[]> words = new ArrayList<String[]>();
        for (String line; (line = r.readLine()) != null; ) {
            String[] f = line.split("\t", -1);
            char k = f[0].charAt(0);
            if (k == 'T') total = Float.parseFloat(f[1]);
            else if (k == 'W') words.add(f);
            else if (k == 'D') derive.add(new Part(f[1], f[2], 3));
            else if (k == 'F') forms.put(f[1], Integer.parseInt(f[2]));
            else {
                List<List<Part>> to = k == 'V' ? v : n;
                int slot = Integer.parseInt(f[1]);
                while (to.size() <= slot) to.add(new ArrayList<Part>());
                to.get(slot).add(new Part(f[2], f[4], rare(Float.parseFloat(f[3]) + 0.3f)));
            }
        }
        r.close();
        for (List<Part> p : v) verb.add(p.toArray(new Part[0]));
        for (List<Part> p : n) noun.add(p.toArray(new Part[0]));
        Set<String> past = new HashSet<String>(Arrays.asList("a", "ðe", "ki"));
        for (String[] f : words) {
            boolean isVerb = f[2].equals("v");
            float rare = rare(Float.parseFloat(f[4]) + (f[3].equals("1") ? 0.5f : 0.05f));
            dictionary.add(f[1]);
            Root a = root(f[1], f[5], rare, isVerb);
            if (f[1].equals("nem")) { a.never = new HashSet<String>(past); a.never.add("ni"); irregular("me", a, past, 2); beNow(a); }
            if (f[1].equals("βipʼa")) {
                a.never = new HashSet<String>(past); a.never.add("ða"); irregular("ŋe", a, past, 2);
                Root go = irregular("βi", a, null, 4); go.timed = go.order = true;
            }
            if (f[1].equals("mima")) {
                Set<String> give = new HashSet<String>(Arrays.asList("me", "ða"));
                a.never = new HashSet<String>(past); a.never.addAll(give); irregular("mi", a, give, 0); irregular("man", a, past, 2);
            }
            insert(a);
            // «Часто»: повтор первых двух звуков.
            Root o = root(f[1], "часто: " + f[5], rare + 3, isVerb);
            int two = Math.min(2, a.s.length);
            o.s = new int[a.s.length + two];
            System.arraycopy(a.s, 0, o.s, 0, two);
            System.arraycopy(a.s, 0, o.s, two, a.s.length);
            o.often = true;
            insert(o);
            if (!forms.containsKey(f[1])) { endings.add(a.s); endingRare.add(rare); }
        }
        for (Map.Entry<String, Integer> f : forms.entrySet()) { endings.add(Sounds.read(f.getKey())); endingRare.add(rare(f.getValue())); }
    }
    private float rare(float count) { return (float) -Math.log(count / total); }
    private static Root root(String s, String gloss, float rare, boolean verb) {
        Root r = new Root(); r.s = Sounds.read(s); r.gloss = gloss; r.rare = rare; r.verb = verb; return r;
    }
    private Root irregular(String s, Root of, Set<String> only, int from) {
        Root r = root(s, of.gloss, of.rare, true); r.irregular = true; r.only = only; r.from = from; insert(r); return r;
    }
    private void beNow(Root of) {
        for (Part p : verb.get(4)) if (!p.id.equals("ak")) {
            Root r = irregular("n" + p.id, of, null, 5); r.timed = r.who = true; r.gloss = "есть + " + p.gloss;
        }
    }
    private void insert(Root r) {
        int at = 0;
        for (int s : r.s) {
            int c = child[at * Sounds.COUNT + s];
            if (c == 0) {
                c = nodes++;
                if (nodes >= ends.length) { ends = Arrays.copyOf(ends, ends.length * 2); child = Arrays.copyOf(child, child.length * 2); }
                child[at * Sounds.COUNT + s] = c;
            }
            at = c;
        }
        r.next = ends[at]; ends[at] = r;
    }

    // ---- поиск ----
    private int[] typed = new int[0];
    private final float[][] rows = new float[64][];
    private final int[] out = new int[64], under = new int[64];
    private final String[] glosses = new String[24];
    private float limit;
    private boolean exact;
    private Map<String, Word> found;

    /** Насколько одна буква похожа на другую: чем проще спутать, тем меньше. */
    private static float swap(int got, int want, int soft) {
        if (got == want) return 0;
        // Забыли, что звук на стыке меняется: энгак-нга вместо энганнга.
        if (got == soft) return 0.3f;
        // Забытый ъ – самая частая ошибка.
        if (want >= 12 && want <= 14 && got == Sounds.base(want)) return 0.4f;
        if (got < Sounds.COUNT && Sounds.base(got) == Sounds.base(want)) return 0.5f;
        if (got == Sounds.G && want == Sounds.NG || got == Sounds.U && want == 18) return 0.5f;
        if (got == Sounds.N && want == Sounds.NG || got == Sounds.NG && want == Sounds.N) return 0.5f;
        if (got == Sounds.I && want == Sounds.E || got == Sounds.E && want == Sounds.I) return 0.6f;
        if (got == 7 && want == 8 || got == 8 && want == 7) return 0.6f;
        if (near(got, want)) return 0.75f;
        return got >= Sounds.COUNT || Sounds.vowel(got) == Sounds.vowel(want) ? 1f : 1.2f;
    }
    /** Соседи на русской раскладке: укнгзхъ / вапэ / смит. */
    private static final int[][] PLACE = new int[Sounds.OTHER + 1][];
    static {
        int[][] at = {{20, 0, 0}, {2, 0, 2}, {4, 0, 4}, {19, 0, 6}, {8, 0, 8}, {21, 0, 10}, {22, 0, 12}, {6, 1, 1}, {11, 1, 3}, {0, 1, 5}, {10, 1, 8}, {5, 1, 10}, {7, 2, 3}, {3, 2, 5}, {9, 2, 7}, {1, 2, 9}};
        for (int[] a : at) PLACE[a[0]] = new int[]{a[1], a[2]};
    }
    private static boolean near(int a, int b) {
        int[] x = PLACE[a < Sounds.COUNT ? Sounds.base(a) : a], y = PLACE[Sounds.base(b)];
        return x != null && y != null && Math.abs(x[0] - y[0]) <= 1 && Math.abs(x[1] - y[1]) <= 2;
    }
    private float drop(int i) {
        if (typed[i] >= Sounds.COUNT) return 0.5f;
        return i > 0 && typed[i] == typed[i - 1] ? 0.5f : 1f;
    }
    private void begin(int[] word, float limit, boolean exact) {
        typed = word; this.limit = limit; this.exact = exact; found = new HashMap<String, Word>();
        int n = word.length + 1;
        for (int d = 0; d < rows.length; d++) if (rows[d] == null || rows[d].length < n) rows[d] = new float[n + 8];
        rows[0][0] = 0;
        for (int i = 1; i < n; i++) rows[0][i] = rows[0][i - 1] + drop(i - 1);
    }
    /** Добавляет звук к построенному слову; false – ушли слишком далеко. */
    private boolean push(int d, int s, int soft) {
        if (d + 1 >= rows.length) return false;
        float[] was = rows[d], now = rows[d + 1];
        out[d] = s; under[d] = soft;
        float add = d > 0 && out[d - 1] == s ? 0.5f : 1f;
        float best = now[0] = was[0] + add;
        for (int i = 1; i <= typed.length; i++) {
            float c = Math.min(was[i - 1] + swap(typed[i - 1], s, soft), Math.min(was[i] + add, now[i - 1] + drop(i - 1)));
            if (d > 0 && i > 1 && typed[i - 1] == out[d - 1] && typed[i - 2] == s && typed[i - 1] != s) c = Math.min(c, rows[d - 1][i - 2] + 0.8f);
            now[i] = c;
            if (c < best) best = c;
        }
        return best <= limit + 1e-4f;
    }
    private void roots(int node, int d) {
        for (int s = 0; s < Sounds.COUNT; s++) {
            int c = child[node * Sounds.COUNT + s];
            if (c == 0) continue;
            for (Root r = ends[c]; r != null; r = r.next) start(r, d, s);
            if (push(d, s, s)) roots(c, d + 1);
        }
    }
    private void start(Root r, int d, int last) {
        int before = d > 0 ? out[d - 1] : -1;
        glosses[0] = r.gloss;
        if (r.irregular) { glue(verb, true, r, r.from, d, last, last, before, 1, r.timed, r.who, r.order, r.rare); return; }
        if (r.often) { if (exact || r.verb) glue(verb, true, r, 0, d, last, last, before, 1, false, false, false, r.rare); return; }
        glue(noun, false, r, 0, d, last, last, before, 1, false, false, false, r.rare);
        glue(verb, true, r, 0, d, last, last, before, 1, false, false, false, r.rare + (r.verb ? 0 : 1.5f));
        // Слова, сложенные на ходу, правильными считаем, но сами их не предлагаем.
        if (exact) for (Part p : derive) {
            if (p.id.equals("m") && !Sounds.vowel(last) || p.id.equals("em") && Sounds.vowel(last)) continue;
            attach(null, false, r, 0, d, last, last, before, 1, false, false, false, r.rare, p);
        }
    }
    /** last – ещё не записанный последний звук: он может измениться из-за следующей части. */
    private void glue(List<Part[]> slots, boolean verbal, Root r, int k, int d, int last, int soft, int before, int n, boolean time, boolean who, boolean order, float rare) {
        if (!verbal || time && (who || order)) finish(d, last, soft, n, rare);
        for (int j = k; j < slots.size(); j++) {
            if (verbal && j > 3 && !time || verbal && j > 4 && !order && !who) break;
            for (Part p : slots.get(j)) {
                if (verbal && j == 4 && order != p.id.equals("ak")) continue;
                if (verbal && n == 1 && (r.never != null && r.never.contains(p.id) || r.only != null && !r.only.contains(p.id))) continue;
                attach(slots, verbal, r, j + 1, d, last, soft, before, n, time || verbal && j == 3, who || verbal && j == 4, order || verbal && j == 3 && p.id.equals("ða"), rare, p);
            }
            if (r.only != null && n == 1 && j >= 3) break;
        }
    }
    private void attach(List<Part[]> slots, boolean verbal, Root r, int k, int d, int last, int soft, int before, int n, boolean time, boolean who, boolean order, float rare, Part p) {
        if (n + 1 >= glosses.length) return;
        int first = p.s[0], x = last, skip = 0;
        if (!Sounds.vowel(x) && !Sounds.vowel(first)) {
            if (Sounds.nasal(first)) { if (first == Sounds.N && (x == Sounds.K || x == Sounds.NG)) first = Sounds.NG; x = first; }
            else if (Sounds.nasal(x)) { int to = Sounds.nasalBefore(first); if (to >= 0) x = to; }
        }
        if (x == before && x == first && Sounds.vowel(first)) skip = 1;
        glosses[n] = p.gloss;
        int end, endSoft, prev, at = d;
        if (p.s.length - skip == 0) { end = last; endSoft = soft; prev = before; }
        else {
            if (!push(at++, x, last)) return;
            int cur = skip == 0 ? first : p.s[1], curSoft = skip == 0 ? p.s[0] : cur;
            prev = x;
            for (int i = skip + 1; i < p.s.length; i++) { if (!push(at++, cur, curSoft)) return; prev = cur; cur = curSoft = p.s[i]; }
            end = cur; endSoft = curSoft;
        }
        float more = rare + p.rare;
        // После к и нг «этот» пишут отдельным словом: na eŋak.
        if (p.id.equals("na") && (last == Sounds.K || last == Sounds.NG)) more += 5;
        if (slots != null) { glue(slots, verbal, r, k, at, end, endSoft, prev, n + 1, time, who, order, more); return; }
        glue(noun, false, r, 0, at, end, endSoft, prev, n + 1, false, false, false, more);
        glue(verb, true, r, 0, at, end, endSoft, prev, n + 1, false, false, false, more);
    }
    private void finish(int d, int last, int soft, int n, float rare) {
        if (!push(d, last, soft)) return;
        float cost = rows[d + 1][typed.length];
        if (cost > limit + 1e-4f) return;
        int[] s = Arrays.copyOf(out, d + 1);
        String key = Sounds.write(s, Sounds.IPA);
        Integer seen = forms.get(key);
        float chain = rare;
        // Целое слово из курса привычнее, чем то же число редких частей.
        if (seen != null) rare = Math.min(rare, rare(seen));
        float score = cost * FAR + rare * RARITY;
        Word old = found.get(key);
        // Перевод берём у самого привычного разбора, даже если слово уже нашлось другим путём.
        if (old != null && old.score <= score && old.chain <= chain) return;
        StringBuilder g = new StringBuilder(glosses[0]);
        for (int i = 1; i < n; i++) g.append(" + ").append(glosses[i]);
        Word w = new Word(s, g.toString(), cost, old == null ? score : Math.min(score, old.score));
        w.chain = chain;
        if (old != null && old.chain <= chain) { w.gloss = old.gloss; w.chain = old.chain; }
        found.put(key, w);
    }
    private static final Comparator<Word> BEST = new Comparator<Word>() {
        @Override public int compare(Word a, Word b) { return Float.compare(a.score, b.score); }
    };
    private List<Word> take(int most) {
        List<Word> l = new ArrayList<Word>(found.values());
        Collections.sort(l, BEST);
        return l.size() > most ? new ArrayList<Word>(l.subList(0, most)) : l;
    }

    /** Разбор правильного слова; null – такого слова по правилам языка нет. */
    synchronized Word parse(int[] word) {
        if (!Sounds.clean(word) || word.length > 40) return null;
        begin(word, 0, true); roots(0, 0);
        List<Word> l = take(1);
        return l.isEmpty() ? null : l.get(0);
    }
    /** Ближайшие правильные слова, лучшее первым. */
    synchronized List<Word> correct(int[] word, int most) {
        int n = word.length;
        if (n < 2 || n > 30) return Collections.emptyList();
        begin(word, n < 3 ? 0.5f : n < 5 ? 1f : n < 8 ? 1.5f : 2f, false); roots(0, 0);
        return take(most);
    }
    /** Можно ли исправить молча: лучшее слово должно быть заметно ближе остальных. */
    static boolean sure(int[] word, List<Word> list) {
        if (word.length < 3 || list.isEmpty()) return false;
        return list.size() == 1 || list.get(1).score - list.get(0).score >= SURE;
    }
    /** Слова, которые начинаются так же. */
    synchronized List<Word> complete(int[] word, int most) {
        found = new HashMap<String, Word>();
        if (word.length == 0) return Collections.emptyList();
        int n = word.length - 1, end = word[n];
        next:
        for (int i = 0; i < endings.size(); i++) {
            int[] e = endings.get(i);
            if (e.length <= word.length) continue;
            for (int j = 0; j < n; j++) if (e[j] != word[j]) continue next;
            // Последняя буква может оказаться началом къ, кх, ку или нг.
            if (e[n] != end && !(end < Sounds.COUNT && Sounds.base(e[n]) == end) && !(end == Sounds.N && e[n] == Sounds.NG)) continue;
            String key = Sounds.write(e, Sounds.IPA);
            found.put(key, new Word(e, "", 0, endingRare.get(i) + 0.15f * (e.length - word.length) + (e[n] == end ? 0 : 1)));
        }
        List<Word> l = take(most), full = new ArrayList<Word>();
        for (Word w : l) { Word p = parse(w.sounds); full.add(new Word(w.sounds, p == null ? "" : p.gloss, 0, w.score)); }
        return full;
    }
}
