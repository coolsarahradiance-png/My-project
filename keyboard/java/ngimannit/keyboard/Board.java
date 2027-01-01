package ngimannit.keyboard;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import java.util.ArrayList;
import java.util.List;

/** Рисует подсказки и клавиши и сообщает о нажатиях. */
final class Board extends View {
    interface Listener {
        void text(String s);
        void key(int type);
        void hold(int type);
        void pick(int index);
    }
    /** Подсказка над клавишами. */
    static final class Hint {
        final String text, gloss; final boolean strong;
        Hint(String text, String gloss, boolean strong) { this.text = text; this.gloss = gloss; this.strong = strong; }
    }
    private final Listener listener;
    private final Colors colors;
    private final float dp;
    private final TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final android.graphics.Rect bounds = new android.graphics.Rect();
    private final Typeface mongol;
    private final Handler clock = new Handler(Looper.getMainLooper());
    private List<List<Key>> rows = new ArrayList<List<Key>>();
    private List<Hint> hints = new ArrayList<Hint>();
    private String action = "";
    private boolean capital, locked, buzz = true;
    private int script;
    private final float strip;
    private final float line;

    private Key down;
    private int finger = -1, hintDown = -1, choice = -1;
    private boolean held, popup;

    Board(Context c, Listener l) {
        super(c);
        listener = l; colors = new Colors(c); dp = getResources().getDisplayMetrics().density;
        boolean wide = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        strip = (wide ? 48 : 72) * dp; line = (wide ? 44 : 56) * dp;
        Typeface m;
        try { m = Typeface.createFromAsset(c.getAssets(), "mongolian.ttf"); } catch (RuntimeException e) { m = Typeface.DEFAULT; }
        mongol = m;
        setBackgroundColor(colors.paper);
        setHapticFeedbackEnabled(true);
    }
    void show(int script, boolean symbols, String action, boolean buzz) {
        this.script = script; this.action = action; this.buzz = buzz; rows = Key.board(script, symbols);
        cancel(); place(); invalidate();
    }
    void capital(boolean on, boolean locked) { capital = on; this.locked = locked; invalidate(); }
    void hints(List<Hint> h) { hints = h; invalidate(); }
    List<Hint> hints() { return hints; }

    @Override protected void onMeasure(int w, int h) { setMeasuredDimension(MeasureSpec.getSize(w), Math.round(strip + line * 4 + 6 * dp)); }
    @Override protected void onSizeChanged(int w, int h, int ow, int oh) { place(); }
    private void place() {
        float pad = 3 * dp, width = getWidth() - 2 * pad, unit = 0;
        for (int i = 0; i < rows.size(); i++) {
            float sum = 0;
            for (Key k : rows.get(i)) sum += k.width;
            unit = width / sum;
            float x = pad, y = strip + line * i;
            for (Key k : rows.get(i)) { k.left = x; k.top = y; x += unit * k.width; k.right = x; k.bottom = y + line; }
        }
    }
    private boolean isMongol(String s) { return !s.isEmpty() && Sounds.scriptOf(s) == Sounds.MONGOL; }
    private void label(Canvas c, String s, float x, float y, float size, int color, boolean bold) {
        paint.setColor(color); paint.setStyle(Paint.Style.FILL); paint.setTextSize(size); paint.setTextAlign(Paint.Align.CENTER);
        boolean m = isMongol(s);
        paint.setTypeface(m ? mongol : bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        float shift = -(paint.ascent() + paint.descent()) / 2;
        if (m) {
            // У монгольских букв поля неровные: ставим по середине самого знака.
            paint.setTextAlign(Paint.Align.LEFT); paint.getTextBounds(s, 0, s.length(), bounds);
            c.save(); c.rotate(90, x, y); c.drawText(s, x - bounds.exactCenterX(), y - bounds.exactCenterY(), paint); c.restore();
        }
        else c.drawText(s, x, y + shift, paint);
    }
    private String shown(Key k) { return capital && k.type == Key.TEXT ? up(k.text) : k.text; }
    private static String up(String s) { return s.substring(0, 1).toUpperCase(java.util.Locale.ROOT) + s.substring(1); }

    @Override protected void onDraw(Canvas c) {
        drawHints(c);
        for (List<Key> r : rows) for (Key k : r) {
            box.set(k.left + 2.5f * dp, k.top + 4 * dp, k.right - 2.5f * dp, k.bottom - 4 * dp);
            boolean plain = k.type == Key.TEXT || k.type == Key.SPACE;
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(k == down ? colors.line : k.type == Key.ENTER ? colors.ink : plain ? colors.key : colors.special);
            c.drawRoundRect(box, 8 * dp, 8 * dp, paint);
            float x = box.centerX(), y = box.centerY();
            if (k.type == Key.TEXT) {
                label(c, shown(k), x, y, (k.text.length() > 1 ? 21 : 24) * dp, colors.ink, false);
                if (k.more.length > 0 && script == Sounds.RUSSIAN && k.top < strip + line * 3) { paint.setColor(colors.soft); c.drawCircle(box.right - 7 * dp, box.top + 7 * dp, 1.8f * dp, paint); }
            } else if (k.type == Key.SPACE) label(c, k.text, x, y, 15 * dp, colors.soft, false);
            else if (!k.text.isEmpty()) label(c, k.text, x, y, 17 * dp, colors.ink, false);
            else icon(c, k.type, x, y);
        }
        if (down != null && down.type == Key.TEXT) { if (popup) drawChoices(c); else if (!held) drawPreview(c); }
    }
    private void icon(Canvas c, int type, float x, float y) {
        float s = 9 * dp;
        Path p = new Path();
        paint.setStyle(Paint.Style.STROKE); paint.setStrokeWidth(2 * dp); paint.setStrokeJoin(Paint.Join.ROUND); paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setColor(type == Key.ENTER ? colors.paper : colors.ink);
        if (type == Key.SHIFT) {
            p.moveTo(x, y - s); p.lineTo(x + s, y); p.lineTo(x + s * 0.45f, y); p.lineTo(x + s * 0.45f, y + s * 0.7f); p.lineTo(x - s * 0.45f, y + s * 0.7f); p.lineTo(x - s * 0.45f, y); p.lineTo(x - s, y); p.close();
            if (capital) paint.setStyle(Paint.Style.FILL_AND_STROKE);
            c.drawPath(p, paint);
            if (locked) c.drawLine(x - s * 0.5f, y + s * 1.2f, x + s * 0.5f, y + s * 1.2f, paint);
        } else if (type == Key.DELETE) {
            p.moveTo(x - s * 1.3f, y); p.lineTo(x - s * 0.5f, y - s * 0.8f); p.lineTo(x + s * 1.2f, y - s * 0.8f); p.lineTo(x + s * 1.2f, y + s * 0.8f); p.lineTo(x - s * 0.5f, y + s * 0.8f); p.close();
            c.drawPath(p, paint);
            c.drawLine(x, y - s * 0.3f, x + s * 0.6f, y + s * 0.3f, paint); c.drawLine(x + s * 0.6f, y - s * 0.3f, x, y + s * 0.3f, paint);
        } else if (type == Key.NEXT) {
            c.drawCircle(x, y, s, paint); c.drawLine(x - s, y, x + s, y, paint); c.drawOval(x - s * 0.45f, y - s, x + s * 0.45f, y + s, paint);
        } else if (type == Key.ENTER) {
            if (action.isEmpty()) { p.moveTo(x + s, y - s * 0.7f); p.lineTo(x + s, y + s * 0.2f); p.lineTo(x - s, y + s * 0.2f); p.moveTo(x - s * 0.4f, y - s * 0.4f); p.lineTo(x - s, y + s * 0.2f); p.lineTo(x - s * 0.4f, y + s * 0.8f); }
            else { p.moveTo(x - s, y); p.lineTo(x + s, y); p.moveTo(x + s * 0.3f, y - s * 0.7f); p.lineTo(x + s, y); p.lineTo(x + s * 0.3f, y + s * 0.7f); }
            c.drawPath(p, paint);
        }
        paint.setStyle(Paint.Style.FILL);
    }
    private void fit(Canvas c, String s, float x, float y, float size, float width, int color, boolean bold) {
        paint.setTextSize(size); paint.setTypeface(isMongol(s) ? mongol : bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        float w = paint.measureText(s);
        if (w > width) { size = Math.max(size * 0.72f, size * width / w); paint.setTextSize(size); s = TextUtils.ellipsize(s, paint, width, TextUtils.TruncateAt.MIDDLE).toString(); }
        paint.setColor(color); paint.setTextAlign(Paint.Align.CENTER); paint.setStyle(Paint.Style.FILL);
        // В строке подсказок монгольское слово лежит на боку, как и в большинстве мессенджеров.
        c.drawText(s, x, y, paint);
    }
    private void drawHints(Canvas c) {
        int n = hints.size();
        if (n == 0) return;
        float w = getWidth() / (float) n;
        for (int i = 0; i < n; i++) {
            Hint h = hints.get(i);
            float x = w * (i + 0.5f);
            if (hintDown == i) { paint.setStyle(Paint.Style.FILL); paint.setColor(colors.line); c.drawRect(w * i, 0, w * (i + 1), strip, paint); }
            if (i > 0) { paint.setColor(colors.line); c.drawRect(w * i - dp / 2, strip * 0.25f, w * i + dp / 2, strip * 0.75f, paint); }
            boolean two = !h.gloss.isEmpty();
            fit(c, h.text, x, two ? 25 * dp : strip * 0.62f, 19 * dp, w - 12 * dp, h.strong ? colors.blue : colors.ink, h.strong);
            if (!two) continue;
            paint.setTypeface(Typeface.DEFAULT); paint.setTextSize(14 * dp);
            int cut = strip > 60 * dp && paint.measureText(h.gloss) > w - 10 * dp ? split(h.gloss) : -1;
            if (cut < 0) fit(c, h.gloss, x, 43 * dp, 14 * dp, w - 10 * dp, colors.soft, false);
            else { fit(c, h.gloss.substring(0, cut), x, 43 * dp, 14 * dp, w - 10 * dp, colors.soft, false); fit(c, h.gloss.substring(cut + 1), x, 61 * dp, 14 * dp, w - 10 * dp, colors.soft, false); }
        }
    }
    /** Пробел ближе к середине: там перевод переносится на вторую строку. */
    private static int split(String s) {
        int best = -1;
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) == ' ' && (i + 1 >= s.length() || s.charAt(i + 1) != '+') && (best < 0 || Math.abs(i - s.length() / 2) < Math.abs(best - s.length() / 2))) best = i;
        return best;
    }
    private void bubble(Canvas c) {
        paint.setStyle(Paint.Style.FILL); paint.setColor(colors.key); c.drawRoundRect(box, 10 * dp, 10 * dp, paint);
        paint.setStyle(Paint.Style.STROKE); paint.setStrokeWidth(1.5f * dp); paint.setColor(colors.line); c.drawRoundRect(box, 10 * dp, 10 * dp, paint);
    }
    private void drawPreview(Canvas c) {
        float x = (down.left + down.right) / 2, half = Math.max((down.right - down.left) / 2, 27 * dp);
        x = Math.max(half + 2 * dp, Math.min(getWidth() - half - 2 * dp, x));
        box.set(x - half, down.top - 52 * dp, x + half, down.top + 2 * dp);
        bubble(c); label(c, shown(down), box.centerX(), box.centerY(), 32 * dp, colors.ink, false);
    }
    private float cell() { return 56 * dp; }
    private float choicesLeft() { float w = cell() * down.more.length; return Math.max(2 * dp, Math.min(getWidth() - w - 2 * dp, (down.left + down.right) / 2 - w / 2)); }
    private void drawChoices(Canvas c) {
        float l = choicesLeft(), w = cell();
        box.set(l, down.top - 56 * dp, l + w * down.more.length, down.top + 2 * dp); bubble(c);
        for (int i = 0; i < down.more.length; i++) {
            if (i == choice) { paint.setStyle(Paint.Style.FILL); paint.setColor(colors.blue); box.set(l + w * i + 4 * dp, down.top - 52 * dp, l + w * (i + 1) - 4 * dp, down.top - 2 * dp); c.drawRoundRect(box, 8 * dp, 8 * dp, paint); }
            label(c, capital ? up(down.more[i]) : down.more[i], l + w * (i + 0.5f), down.top - 27 * dp, 25 * dp, i == choice ? colors.paper : colors.ink, false);
        }
    }

    private final Runnable hold = new Runnable() {
        @Override public void run() {
            if (down == null) return;
            held = true;
            if (down.type == Key.DELETE) { listener.key(Key.DELETE); clock.postDelayed(this, 55); return; }
            if (down.type == Key.TEXT && down.more.length > 0) { popup = true; choice = 0; tap(); }
            else if (down.type == Key.SPACE || down.type == Key.NEXT) { int t = down.type; cancel(); listener.hold(t); }
            else if (down.type == Key.SHIFT) { cancel(); listener.hold(Key.SHIFT); }
            else held = false;
            invalidate();
        }
    };
    private void tap() { if (buzz) performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP); }
    private void cancel() { clock.removeCallbacks(hold); down = null; finger = -1; hintDown = -1; popup = held = false; choice = -1; invalidate(); }
    Key at(float x, float y) {
        for (List<Key> r : rows) for (Key k : r) if (y >= k.top && y < k.bottom && x >= k.left && x < k.right) return k;
        if (y < strip || rows.isEmpty()) return null;
        // Край экрана относим к крайней клавише.
        for (List<Key> r : rows) if (y < r.get(0).bottom) return x < r.get(0).left ? r.get(0) : r.get(r.size() - 1);
        List<Key> r = rows.get(rows.size() - 1);
        for (Key k : r) if (x < k.right) return k;
        return r.get(r.size() - 1);
    }
    private void release() {
        Key k = down; boolean was = held; String s = popup && choice >= 0 ? k.more[choice] : null; boolean wasPopup = popup;
        cancel();
        if (k == null) return;
        if (wasPopup) { if (s != null) listener.text(s); return; }
        if (k.type == Key.TEXT) listener.text(k.text);
        else if (!was) listener.key(k.type);
    }
    private void press(MotionEvent e, int i) {
        float x = e.getX(i), y = e.getY(i);
        finger = e.getPointerId(i);
        if (y < strip) { int n = hints.size(); hintDown = n == 0 ? -1 : Math.min(n - 1, (int) (x / (getWidth() / (float) n))); invalidate(); return; }
        down = at(x, y);
        if (down == null) return;
        held = popup = false; tap();
        clock.postDelayed(hold, down.type == Key.DELETE ? 420 : 350);
        invalidate();
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
        int i = e.getActionIndex();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: cancel(); press(e, i); break;
            // Быстрый набор двумя пальцами: вторая клавиша завершает первую.
            case MotionEvent.ACTION_POINTER_DOWN: release(); press(e, i); break;
            case MotionEvent.ACTION_MOVE: {
                int p = e.findPointerIndex(finger);
                if (p < 0) break;
                if (popup) { int n = (int) Math.floor((e.getX(p) - choicesLeft()) / cell()); choice = e.getY(p) > down.bottom + 24 * dp ? -1 : Math.max(0, Math.min(down.more.length - 1, n)); invalidate(); }
                else if (down != null && !held) {
                    float slack = 14 * dp;
                    if (e.getX(p) < down.left - slack || e.getX(p) > down.right + slack || e.getY(p) < down.top - slack || e.getY(p) > down.bottom + slack) {
                        Key k = at(e.getX(p), e.getY(p));
                        if (k != null && k != down && k.type == Key.TEXT && down.type == Key.TEXT) { down = k; clock.removeCallbacks(hold); clock.postDelayed(hold, 350); invalidate(); }
                        else if (k != down) cancel();
                    }
                }
                break;
            }
            case MotionEvent.ACTION_POINTER_UP: if (e.getPointerId(i) != finger) break; // иначе отпустили нажатую клавишу
            case MotionEvent.ACTION_UP:
                if (hintDown >= 0) { int h = hintDown; boolean inside = e.getY(i) < strip + 10 * dp; cancel(); if (inside) { tap(); listener.pick(h); } }
                else release();
                break;
            case MotionEvent.ACTION_CANCEL: cancel(); break;
            default:
        }
        return true;
    }
    @Override protected void onDetachedFromWindow() { cancel(); super.onDetachedFromWindow(); }
}
