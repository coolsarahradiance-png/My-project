package ngimannit.keyboard;

import android.view.KeyEvent;
import android.view.inputmethod.InputConnection;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Набор слова: что сейчас пишется, что предложить и когда исправить. */
final class Typing {
    interface Screen { InputConnection input(); void changed(); void learned(String word); }
    private final Screen screen;
    private final Set<String> own;
    Language language;
    /** В паролях и адресах ничего не подчёркиваем и не меняем. */
    boolean plain, fix = true, suggest = true;
    int script;

    private final StringBuilder word = new StringBuilder();
    private List<Language.Word> offers = Collections.emptyList();
    private Language.Word parsed;
    private boolean sure, autoSpace;
    /** Последнее исправление: стирание сразу после него возвращает набранное. */
    private String typedBefore, fixedTo;

    Typing(Screen s, Set<String> own) { screen = s; this.own = own; }

    void words(Set<String> fresh) { own.clear(); own.addAll(fresh); }
    String word() { return word.toString(); }
    List<Language.Word> offers() { return offers; }
    Language.Word parsed() { return parsed; }
    boolean willFix() { return fix && sure && !name() && !mine() && !offers.isEmpty(); }
    boolean mine() { return own.contains(key(word.toString())); }
    /** Слово с большой буквы может быть именем: само не меняем, только предлагаем. */
    private boolean name() { return word.length() > 0 && Character.isUpperCase(word.charAt(0)); }
    private static String key(String w) { return w.toLowerCase(Locale.ROOT).replace("\u0301", ""); }
    String write(Language.Word w) {
        String s = Sounds.write(w.sounds, script);
        return name() ? s.substring(0, 1).toUpperCase(Locale.ROOT) + s.substring(1) : s;
    }
    static boolean letter(String s) {
        char c = s.charAt(0);
        return Character.isLetter(c) || c == 'ʼ' || c == '\u0301';
    }

    void reset() { word.setLength(0); typedBefore = fixedTo = null; autoSpace = false; think(); }
    /** Заканчивает слово как есть, например когда палец поставил курсор в другое место. */
    void leave() {
        InputConnection in = screen.input();
        if (word.length() > 0 && in != null) in.finishComposingText();
        reset();
    }
    private void think() {
        offers = Collections.emptyList(); parsed = null; sure = false;
        if (word.length() > 0 && language != null && !plain) {
            int[] s = Sounds.read(word.toString());
            parsed = language.parse(s);
            List<Language.Word> all = new ArrayList<Language.Word>();
            if (parsed == null && !mine()) { all.addAll(language.correct(s, 3)); sure = Language.sure(s, all); }
            for (Language.Word w : language.complete(s, 3)) {
                boolean has = false;
                for (Language.Word x : all) if (java.util.Arrays.equals(x.sounds, w.sounds)) has = true;
                if (!has) all.add(w);
            }
            offers = all;
        }
        screen.changed();
    }
    void text(String s) {
        InputConnection in = screen.input();
        if (in == null) return;
        typedBefore = fixedTo = null;
        if (letter(s) && !plain) {
            autoSpace = false; word.append(s); in.setComposingText(word, 1); think();
            return;
        }
        if (plain) { in.commitText(s, 1); return; }
        boolean mark = ",.?!:;…᠂᠃".contains(s);
        if (word.length() > 0) { end(s, true); return; }
        // После выбранной подсказки пробел уже стоит: знак ставим перед ним.
        if (mark && afterSpace(in)) { in.deleteSurroundingText(1, 0); in.commitText(s + " ", 1); }
        else in.commitText(s, 1);
        if (!mark) autoSpace = false;
    }
    private boolean afterSpace(InputConnection in) {
        CharSequence b = in.getTextBeforeCursor(1, 0);
        return autoSpace && b != null && " ".contentEquals(b);
    }
    void space() {
        if (word.length() > 0) { end(" ", true); return; }
        InputConnection in = screen.input();
        if (in == null) return;
        typedBefore = fixedTo = null;
        if (afterSpace(in)) { autoSpace = false; return; }
        autoSpace = false;
        in.commitText(" ", 1);
    }
    /** Завершает слово и ставит то, что нажали после него. */
    private void end(String after, boolean mayFix) {
        InputConnection in = screen.input();
        if (in == null) return;
        String was = word.toString();
        String now = mayFix && willFix() ? write(offers.get(0)) : was;
        in.beginBatchEdit();
        in.commitText(now + after, 1);
        in.endBatchEdit();
        reset();
        if (!now.equals(was)) { typedBefore = was + after; fixedTo = now + after; }
    }
    void finish() { if (word.length() > 0) end("", true); }
    void pick(Language.Word w) {
        InputConnection in = screen.input();
        if (in == null) return;
        in.commitText(write(w) + " ", 1);
        reset(); autoSpace = true;
    }
    /** Нажали на своё слово в подсказках: оставить его и запомнить. */
    void keep() {
        InputConnection in = screen.input();
        if (in == null || word.length() == 0) return;
        if (parsed == null) remember(word.toString());
        in.commitText(word + " ", 1);
        reset(); autoSpace = true;
    }
    private void remember(String w) { own.add(key(w)); screen.learned(key(w)); }
    void delete() {
        InputConnection in = screen.input();
        if (in == null) return;
        autoSpace = false;
        if (fixedTo != null) {
            String was = typedBefore, fixed = fixedTo;
            typedBefore = fixedTo = null;
            CharSequence before = in.getTextBeforeCursor(fixed.length(), 0);
            CharSequence selected = in.getSelectedText(0);
            if ((selected == null || selected.length() == 0) && before != null && fixed.contentEquals(before)) {
                in.beginBatchEdit();
                in.deleteSurroundingText(fixed.length(), 0);
                in.commitText(was, 1);
                in.endBatchEdit();
                int n = was.length();
                while (n > 0 && !letter(was.substring(n - 1, n))) n--;
                if (n > 0) remember(was.substring(0, n));
                return;
            }
        }
        if (word.length() > 0) {
            int cut = 1;
            // Знак ʼ ʰ ʷ и ударение стираются вместе со своей буквой.
            while (cut < word.length() && "ʼʰʷ\u0301".indexOf(word.charAt(word.length() - cut)) >= 0) cut++;
            word.setLength(word.length() - cut);
            in.setComposingText(word, 1);
            think();
            return;
        }
        in.sendKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_DEL));
        in.sendKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_DEL));
    }
    void moved(int start, int end, int composeEnd) {
        if (word.length() == 0) return;
        if (composeEnd >= 0) { if (start != composeEnd || end != composeEnd) leave(); return; }
        // Подчёркивания нет: либо оно ещё не дошло, либо поле очистили снаружи.
        InputConnection in = screen.input();
        CharSequence before = in == null ? null : in.getTextBeforeCursor(word.length(), 0);
        if (before == null || !word.toString().contentEquals(before)) reset();
    }
}
