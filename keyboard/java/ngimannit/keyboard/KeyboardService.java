package ngimannit.keyboard;

import android.content.res.Configuration;
import android.inputmethodservice.InputMethodService;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.InputType;
import android.util.Log;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputMethodManager;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

public final class KeyboardService extends InputMethodService implements Board.Listener, Typing.Screen {
    private static volatile Language language;
    private Prefs prefs;
    private Board board;
    private Typing typing;
    private boolean symbols, capital, locked, hints, gloss;
    private long shiftAt;

    @Override public void onCreate() {
        super.onCreate();
        prefs = new Prefs(this);
        typing = new Typing(this, prefs.words());
        typing.script = prefs.script();
        if (language != null) { typing.language = language; return; }
        final Handler main = new Handler(Looper.getMainLooper());
        new Thread(new Runnable() {
            @Override public void run() {
                try { if (language == null) language = new Language(getAssets().open("lang.tsv")); }
                catch (IOException e) { Log.e("ngimannit", "Словарь не открылся", e); return; }
                main.post(new Runnable() { @Override public void run() { typing.language = language; } });
            }
        }).start();
    }
    @Override public View onCreateInputView() { board = new Board(this, this); draw(); return board; }
    @Override public boolean onEvaluateFullscreenMode() { return false; }
    @Override public void onConfigurationChanged(Configuration c) { typing.leave(); super.onConfigurationChanged(c); }

    @Override public void onStartInput(EditorInfo info, boolean restarting) {
        super.onStartInput(info, restarting);
        typing.reset();
        int kind = info.inputType & InputType.TYPE_MASK_CLASS, how = info.inputType & InputType.TYPE_MASK_VARIATION;
        boolean text = kind == InputType.TYPE_CLASS_TEXT;
        typing.plain = !text || (info.inputType & InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS) != 0
            || how == InputType.TYPE_TEXT_VARIATION_PASSWORD || how == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD || how == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
            || how == InputType.TYPE_TEXT_VARIATION_URI || how == InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS || how == InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS;
        symbols = kind == InputType.TYPE_CLASS_NUMBER || kind == InputType.TYPE_CLASS_PHONE || kind == InputType.TYPE_CLASS_DATETIME;
        capital = locked = false;
    }
    @Override public void onStartInputView(EditorInfo info, boolean restarting) {
        super.onStartInputView(info, restarting);
        // Настройки могли поменять, пока клавиатура была скрыта.
        typing.fix = prefs.on(Prefs.FIX); hints = prefs.on(Prefs.HINTS); gloss = prefs.on(Prefs.GLOSS);
        typing.words(prefs.words());
        draw();
    }
    @Override public void onFinishInputView(boolean finishing) { typing.leave(); super.onFinishInputView(finishing); }
    @Override public void onUpdateSelection(int os, int oe, int s, int e, int cs, int ce) { super.onUpdateSelection(os, oe, s, e, cs, ce); typing.moved(s, e, ce); }

    private String action() {
        EditorInfo i = getCurrentInputEditorInfo();
        if (i == null || (i.imeOptions & EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0) return "";
        int a = i.imeOptions & EditorInfo.IME_MASK_ACTION;
        return a == EditorInfo.IME_ACTION_NONE || a == EditorInfo.IME_ACTION_UNSPECIFIED ? "" : "→";
    }
    private void draw() {
        if (board == null) return;
        board.show(typing.script, symbols, action(), prefs.on(Prefs.BUZZ));
        board.capital(capital, locked);
        changed();
    }

    // ---- нажатия ----
    @Override public void text(String s) {
        typing.text(capital && Typing.letter(s) ? s.substring(0, 1).toUpperCase(java.util.Locale.ROOT) + s.substring(1) : s);
        if (capital && !locked) { capital = false; board.capital(false, false); }
    }
    @Override public void key(int type) {
        switch (type) {
            case Key.SPACE: typing.space(); if (symbols && !typing.plain) { symbols = false; draw(); } break;
            case Key.DELETE: typing.delete(); break;
            case Key.SHIFT: {
                long now = SystemClock.uptimeMillis();
                if (locked) capital = locked = false;
                else if (capital && now - shiftAt < 400) locked = true;
                else capital = !capital;
                shiftAt = now; board.capital(capital, locked); break;
            }
            case Key.SYMBOLS: symbols = true; draw(); break;
            case Key.LETTERS: symbols = false; draw(); break;
            case Key.SCRIPT:
                typing.leave(); typing.script = (typing.script + 1) % 3; prefs.script(typing.script); symbols = capital = locked = false; draw(); break;
            case Key.NEXT: next(); break;
            case Key.ENTER: enter(); break;
            default:
        }
    }
    @Override public void hold(int type) {
        if (type == Key.SHIFT) { capital = locked = true; board.capital(true, true); }
        else picker();
    }
    private void picker() { InputMethodManager m = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE); if (m != null) m.showInputMethodPicker(); }
    private void next() {
        typing.leave();
        boolean done = false;
        // Способ для новых Android появился позже, чем библиотека, с которой мы собираем.
        try { done = (Boolean) InputMethodService.class.getMethod("switchToNextInputMethod", boolean.class).invoke(this, false); }
        catch (ReflectiveOperationException e) {
            InputMethodManager m = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (m != null && getWindow() != null && getWindow().getWindow() != null) done = m.switchToNextInputMethod(getWindow().getWindow().getAttributes().token, false);
        }
        if (!done) picker();
    }
    private void enter() {
        typing.finish();
        InputConnection in = getCurrentInputConnection();
        if (in == null) return;
        if (action().isEmpty()) { in.commitText("\n", 1); typing.reset(); }
        else in.performEditorAction(getCurrentInputEditorInfo().imeOptions & EditorInfo.IME_MASK_ACTION);
    }

    // ---- подсказки ----
    private static final int OWN = -1;
    private final List<Integer> shown = new ArrayList<Integer>();
    @Override public void changed() {
        if (board == null || typing == null) return;
        List<Board.Hint> h = new ArrayList<Board.Hint>();
        shown.clear();
        String word = typing.word();
        if (hints && !typing.plain && !word.isEmpty()) {
            boolean known = typing.parsed() != null || typing.mine();
            h.add(new Board.Hint(word, typing.parsed() != null ? (gloss ? typing.parsed().gloss : "") : typing.mine() ? "моё слово" : "оставить так", false));
            shown.add(OWN);
            for (int i = 0; i < typing.offers().size() && h.size() < 3; i++) {
                Language.Word w = typing.offers().get(i);
                h.add(new Board.Hint(typing.write(w), gloss ? w.gloss : "", i == 0 && !known && typing.willFix()));
                shown.add(i);
            }
        }
        board.hints(h);
    }
    @Override public void pick(int i) {
        if (i >= shown.size()) return;
        int n = shown.get(i);
        if (n == OWN) typing.keep(); else typing.pick(typing.offers().get(n));
    }
    @Override public InputConnection input() { return getCurrentInputConnection(); }
    @Override public void learned(String w) { prefs.learn(w); }
}
