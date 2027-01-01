package ngimannit.keyboard;

import java.io.*;
import java.util.*;

/** Сверяет клавиатуру с ядром языка и измеряет, как часто она верно исправляет опечатки. */
public final class LanguageTest {
    static void fail(String s) { bad++; if (bad < 25) System.out.println("  ОШИБКА " + s); }
    static int bad;
    public static void main(String[] a) throws Exception {
        long t0 = System.nanoTime();
        Language l = new Language(new FileInputStream("keyboard/assets/lang.tsv"));
        System.out.printf("загрузка %d мс%n", (System.nanoTime() - t0) / 1000000);
        List<String> course = new ArrayList<String>();
        int forms = 0, raw = 0;
        BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream("keyboard/build/fixtures.tsv"), "UTF-8"));
        for (String line; (line = r.readLine()) != null; ) {
            String[] f = line.split("\t", -1);
            int[] s = Sounds.read(f[2]);
            if (f[0].equals("raw")) { raw++; if ((l.parse(s) != null) != f[1].equals("1")) fail("разбор не как в ядре: " + f[2] + " ядро " + f[1]); continue; }
            forms++;
            if (l.parse(s) == null) fail("не узнаёт " + f[1] + " " + f[2]);
            if (!Sounds.write(s, Sounds.RUSSIAN).equals(f[3]) || !Arrays.equals(Sounds.read(f[3]), s)) fail("русская запись " + f[2] + " " + f[3]);
            if (!Sounds.write(s, Sounds.MONGOL).equals(f[4]) || !Arrays.equals(Sounds.read(f[4]), s)) fail("монгольская запись " + f[2]);
            if (f[0].equals("course")) course.add(f[3]);
        }
        System.out.println("форм " + forms + ", сырых " + raw + ", расхождений " + bad);
        Random rnd = new Random(5);
        String letters = "укнгзхъвапэсмит";
        Map<String, String> near = new HashMap<String, String>();
        for (String[] n : new String[][]{{"у", "кв"}, {"к", "унва"}, {"н", "кгап"}, {"г", "нзпэ"}, {"з", "гхэ"}, {"х", "зъэ"}, {"ъ", "х"}, {"в", "укас"}, {"а", "кнвпсм"}, {"п", "нгаэми"}, {"э", "зхпит"}, {"с", "вам"}, {"м", "апси"}, {"и", "пэмт"}, {"т", "эи"}}) near.put(n[0], n[1]);
        int typos = 0, valid = 0, first = 0, three = 0, auto = 0, wrong = 0; long spent = 0, worst = 0;
        List<String> misses = new ArrayList<String>();
        for (String w : course) for (int k = 0; k < 3; k++) {
            if (w.length() < 4) continue;
            StringBuilder b = new StringBuilder(w); int at = rnd.nextInt(w.length());
            switch (rnd.nextInt(4)) {
                case 0: b.deleteCharAt(at); break;
                case 1: String n = near.get("" + w.charAt(at)); b.setCharAt(at, n.charAt(rnd.nextInt(n.length()))); break;
                case 2: b.insert(at, near.get("" + w.charAt(at)).charAt(0)); break;
                default: if (at + 1 >= w.length()) at--; char c = b.charAt(at); b.setCharAt(at, b.charAt(at + 1)); b.setCharAt(at + 1, c);
            }
            String t = b.toString(); if (t.equals(w)) continue;
            typos++;
            int[] s = Sounds.read(t);
            long q = System.nanoTime();
            if (l.parse(s) != null) { valid++; continue; }
            List<Language.Word> c = l.correct(s, 3);
            q = System.nanoTime() - q; spent += q; worst = Math.max(worst, q);
            boolean sure = Language.sure(s, c);
            for (int i = 0; i < c.size(); i++) if (Sounds.write(c.get(i).sounds, Sounds.RUSSIAN).equals(w)) { three++; if (i == 0) first++; }
            if (sure) { if (Sounds.write(c.get(0).sounds, Sounds.RUSSIAN).equals(w)) auto++; else { wrong++; if (misses.size() < 14) misses.add(t + " → " + Sounds.write(c.get(0).sounds, 0) + ", а было " + w); } }
        }
        int inv = typos - valid;
        System.out.printf("опечаток %d; из них стали другим правильным словом %d; верное слово первым %.0f%%, в тройке %.0f%%; само исправило верно %.0f%%, неверно %.1f%%%n", typos, valid, 100f * first / inv, 100f * three / inv, 100f * auto / inv, 100f * wrong / inv);
        System.out.printf("время: среднее %.1f мс, худшее %.0f мс%n", spent / 1e6 / inv, worst / 1e6);
        for (String m : misses) System.out.println("  " + m);
        for (String s : new String[]{"энгакнга", "кинэниап", "пъавиниапка", "нимпаниа", "къине", "сэтэс", "нганинап"}) {
            StringBuilder o = new StringBuilder(s + ":");
            for (Language.Word w : l.correct(Sounds.read(s), 3)) o.append(" ").append(Sounds.write(w.sounds, 0)).append(" (").append(w.gloss).append(")");
            System.out.println(o);
        }
        StringBuilder o = new StringBuilder("къин…:"); for (Language.Word w : l.complete(Sounds.read("къин"), 3)) o.append(" ").append(Sounds.write(w.sounds, 0)).append(" (").append(w.gloss).append(")");
        System.out.println(o);
        if (bad > 0) System.exit(1);
    }
}
