package ngimannit.keyboard;

import static org.junit.Assert.*;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Looper;
import android.os.SystemClock;
import android.text.InputType;
import android.view.MotionEvent;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.widget.EditText;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.time.Duration;
import java.util.*;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.*;
import org.robolectric.shadows.ShadowLooper;

/** Нажимает клавиши настоящими касаниями и смотрит, что попало в текстовое поле Android. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w360dp-h740dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class AndroidTest implements Typing.Screen {
    static Language language;
    Activity activity; EditText field; InputConnection in; Typing typing; final Set<String> own = new HashSet<String>();
    String learned = "";

    @BeforeClass public static void load() throws Exception { language = new Language(new FileInputStream("keyboard/assets/lang.tsv")); }
    @Before public void open() {
        activity = Robolectric.buildActivity(Activity.class).setup().get();
        field = new EditText(activity); activity.setContentView(field); field.requestFocus();
        // Здесь у окна нет фокуса, поэтому клавишу стирания передаём полю сами.
        in = new android.view.inputmethod.InputConnectionWrapper(field.onCreateInputConnection(new EditorInfo()), false) { @Override public boolean sendKeyEvent(android.view.KeyEvent e) { return field.dispatchKeyEvent(e); } };
        typing = new Typing(this, own); typing.language = language;
    }
    @Override public InputConnection input() { return in; }
    @Override public void changed() { }
    @Override public void learned(String w) { learned = w; }
    String text() { return field.getText().toString(); }
    void type(String s) {
        for (int i = 0; i < s.length(); i++) { String c = s.substring(i, i + 1); if (c.equals(" ")) typing.space(); else if (c.equals("<")) typing.delete(); else typing.text(c);
            ShadowLooper.idleMainLooper();
            int a = field.getSelectionStart(); int e = android.view.inputmethod.BaseInputConnection.getComposingSpanEnd(field.getText()); typing.moved(a, field.getSelectionEnd(), e); }
    }

    @Test public void fixesOnSpaceAndMark() {
        type("кинэниап "); assertEquals("къинэниап ", text());
        type("энгакнга, "); assertEquals("къинэниап энганнга, ", text());
    }
    @Test public void leavesRightWords() { type("нап энганнга. тхан тэмэниик? "); assertEquals("нап энганнга. тхан тэмэниик? ", text()); }
    @Test public void deleteBringsBack() {
        type("кинэниап <"); assertEquals("кинэниап ", text()); assertEquals("кинэниап", learned);
        type("кинэниап "); assertEquals("кинэниап кинэниап ", text());
        type("<<"); assertEquals("кинэниап кинэниа", text());
    }
    @Test public void namesStay() { type("Кинэниап "); assertEquals("Кинэниап ", text()); }
    @Test public void switchedOff() { typing.fix = false; type("кинэниап "); assertEquals("кинэниап ", text()); }
    @Test public void passwordsUntouched() { typing.plain = true; type("кинэниап "); assertEquals("кинэниап ", text()); }
    @Test public void pickThenMark() {
        type("къин"); typing.pick(typing.offers().get(0)); type("."); assertTrue(text(), text().endsWith(". ")); assertFalse(text(), text().contains(" ."));
    }
    @Test public void movedCursorAfterPick() { type("къин"); typing.pick(typing.offers().get(0)); field.setSelection(2); type("."); assertTrue(text(), text().startsWith("къ.ин")); }
    @Test public void movedCursorKeepsText() {
        type("кинэни"); field.setSelection(2); typing.moved(2, 2, 6); typing.text("а"); assertEquals("кианэни", text());
    }
    @Test public void clearedFromOutside() { type("къинэ"); field.setText(""); typing.moved(0, 0, -1); type("нап "); assertEquals("нап ", text()); }
    @Test public void otherScripts() {
        typing.script = Sounds.IPA; typing.text("k"); typing.text("i"); typing.text("n"); typing.text("e"); typing.text("n"); typing.text("i"); typing.text("a"); typing.text("p"); typing.space();
        assertEquals("kʼineniap ", text());
        typing.script = Sounds.MONGOL; for (char c : "ᠺᠢᠨᠧᠨᠢᠠᠫ".toCharArray()) typing.text("" + c); typing.space();
        assertEquals("kʼineniap ᠷᠢᠨᠧᠨᠢᠠᠫ ", text());
    }

    // ---- сама служба: касания по нарисованным клавишам ----
    KeyboardService service; Board board;
    void keyboard() throws Exception {
        activity = Robolectric.buildActivity(SetupActivity.class).setup().get();
        service = Robolectric.buildService(KeyboardService.class).create().get();
        for (int i = 0; i < 100; i++) { Thread.sleep(20); ShadowLooper.idleMainLooper(); java.lang.reflect.Field f = KeyboardService.class.getDeclaredField("typing"); f.setAccessible(true); typing = (Typing) f.get(service); if (typing.language != null) break; }
        assertNotNull(typing.language);
        EditorInfo info = new EditorInfo(); info.inputType = InputType.TYPE_CLASS_TEXT;
        java.lang.reflect.Field c = android.inputmethodservice.InputMethodService.class.getDeclaredField("mStartedInputConnection"); c.setAccessible(true); c.set(service, in);
        service.onStartInput(info, false);
        board = (Board) service.onCreateInputView();
        service.onStartInputView(info, false);
        int w = activity.getResources().getDisplayMetrics().widthPixels;
        board.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), 0); board.layout(0, 0, w, board.getMeasuredHeight());
    }
    void touch(int action, float x, float y) { long t = SystemClock.uptimeMillis(); MotionEvent e = MotionEvent.obtain(t, t, action, x, y, 0); board.onTouchEvent(e); e.recycle(); }
    float[] find(String key, int type) {
        for (float y = (board.getWidth() > 1000 ? 48 : 72) * 2 + 10; y < board.getHeight(); y += 10) for (float x = 5; x < board.getWidth(); x += 6) { Key k = board.at(x, y); if (k != null && k.type == type && (key == null || k.text.equals(key))) return new float[]{(k.left + k.right) / 2, (k.top + k.bottom) / 2}; }
        throw new AssertionError("нет клавиши " + key + " " + type);
    }
    void press(String key, int type) { float[] p = find(key, type); touch(MotionEvent.ACTION_DOWN, p[0], p[1]); touch(MotionEvent.ACTION_UP, p[0], p[1]); }
    void shot(String name) throws Exception { shot(board, name); }
    static void shot(View v, String name) throws Exception {
        Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888); v.draw(new Canvas(b));
        new java.io.File("keyboard/build/shots").mkdirs(); FileOutputStream o = new FileOutputStream("keyboard/build/shots/" + name + ".png"); b.compress(Bitmap.CompressFormat.PNG, 100, o); o.close();
    }
    void tour(String suffix) throws Exception {
        keyboard();
        for (char c : "кинэниап".toCharArray()) press("" + c, Key.TEXT);
        shot("fix" + suffix);
        press(null, Key.SPACE); assertEquals("къинэниап ", text());
        float[] k = find("к", Key.TEXT); touch(MotionEvent.ACTION_DOWN, k[0], k[1]); ShadowLooper.idleMainLooper(400, java.util.concurrent.TimeUnit.MILLISECONDS); shot("hold" + suffix);
        touch(MotionEvent.ACTION_UP, k[0], k[1]); assertEquals("къинэниап къ", text());
        press("и", Key.TEXT); press("н", Key.TEXT); shot("complete" + suffix);
        touch(MotionEvent.ACTION_DOWN, board.getWidth() / 2f, 40); touch(MotionEvent.ACTION_UP, board.getWidth() / 2f, 40); assertTrue(text(), text().startsWith("къинэниап къин") && text().endsWith(" "));
        press(null, Key.SYMBOLS); shot("symbols" + suffix); press("5", Key.TEXT); assertTrue(text().endsWith(" 5")); press(null, Key.LETTERS);
        press(null, Key.SCRIPT); for (String s : new String[]{"kʼ", "i", "n", "e"}) press(s, Key.TEXT); shot("ipa" + suffix); assertTrue(text(), text().endsWith("kʼine"));
        press(null, Key.DELETE); press(null, Key.DELETE); press(null, Key.DELETE); press(null, Key.DELETE); assertTrue(text(), text().endsWith("5"));
        press(null, Key.SCRIPT); for (String s : new String[]{"ᠷ", "ᠢ", "ᠨ", "ᠧ"}) press(s, Key.TEXT); shot("mongol" + suffix);
        press(null, Key.SCRIPT); press(null, Key.SHIFT); press("н", Key.TEXT); press("а", Key.TEXT); assertTrue(text(), text().endsWith("На"));
        press(null, Key.ENTER); assertTrue(text().endsWith("\n"));
        View page = ((android.view.ViewGroup) activity.findViewById(android.R.id.content)).getChildAt(0);
        View inner = ((android.view.ViewGroup) page).getChildAt(0);
        shot(inner, "setup" + suffix);
    }
    @Test public void tourLight() throws Exception { tour(""); }
    @Test @Config(sdk = 34, qualifiers = "w360dp-h740dp-night-xhdpi") public void tourNight() throws Exception { tour("-night"); }
    @Test @Config(sdk = 34, qualifiers = "w740dp-h360dp-land-xhdpi") public void landscape() throws Exception { keyboard(); press("н", Key.TEXT); press("а", Key.TEXT); shot("land"); assertEquals("на", text()); }
    /** Быстрый набор: второй палец опускается раньше, чем поднят первый. */
    @Test public void twoFingers() throws Exception {
        keyboard(); float[] a = find("н", Key.TEXT), b = find("а", Key.TEXT); long t = SystemClock.uptimeMillis();
        touch(MotionEvent.ACTION_DOWN, a[0], a[1]);
        MotionEvent.PointerProperties p0 = new MotionEvent.PointerProperties(), p1 = new MotionEvent.PointerProperties(); p0.id = 0; p1.id = 1;
        MotionEvent.PointerCoords c0 = new MotionEvent.PointerCoords(), c1 = new MotionEvent.PointerCoords(); c0.x = a[0]; c0.y = a[1]; c1.x = b[0]; c1.y = b[1];
        MotionEvent.PointerProperties[] ps = {p0, p1}; MotionEvent.PointerCoords[] cs = {c0, c1};
        board.onTouchEvent(MotionEvent.obtain(t, t, MotionEvent.ACTION_POINTER_DOWN | 1 << 8, 2, ps, cs, 0, 0, 1, 1, 0, 0, 0, 0));
        board.onTouchEvent(MotionEvent.obtain(t, t, MotionEvent.ACTION_POINTER_UP, 2, ps, cs, 0, 0, 1, 1, 0, 0, 0, 0));
        board.onTouchEvent(MotionEvent.obtain(t, t, MotionEvent.ACTION_UP, 1, new MotionEvent.PointerProperties[]{p1}, new MotionEvent.PointerCoords[]{c1}, 0, 0, 1, 1, 0, 0, 0, 0));
        assertEquals("на", text());
    }
}
