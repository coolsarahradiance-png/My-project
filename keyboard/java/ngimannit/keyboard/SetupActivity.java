package ngimannit.keyboard;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Включение клавиатуры по шагам и настройки. */
public final class SetupActivity extends Activity {
    private Colors colors;
    private Prefs prefs;
    private float dp;
    private LinearLayout page;
    private Button enable, choose;
    private TextView state;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        colors = new Colors(this); prefs = new Prefs(this); dp = getResources().getDisplayMetrics().density;
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true); scroll.setBackgroundColor(getColor(R.color.paper));
        page = new LinearLayout(this); page.setBackgroundColor(getColor(R.color.paper)); page.setOrientation(LinearLayout.VERTICAL);
        int pad = Math.round(20 * dp); page.setPadding(pad, pad, pad, pad * 2);
        scroll.addView(page); setContentView(scroll);

        say("Клавиатура нгиманнит", 28, true);
        state = say("", 17, false);
        enable = button("1. Включить клавиатуру", new View.OnClickListener() { @Override public void onClick(View v) {
            Toast.makeText(SetupActivity.this, "Включи «Нгиманнит: клавиатура» и вернись сюда", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_INPUT_METHOD_SETTINGS));
        } });
        choose = button("2. Выбрать её", new View.OnClickListener() { @Override public void onClick(View v) { manager().showInputMethodPicker(); } });
        EditText field = new EditText(this);
        field.setHint("Попробуй здесь: кинэниап"); field.setTextSize(20); field.setTextColor(colors.ink); field.setHintTextColor(colors.soft);
        field.setMinHeight(Math.round(56 * dp)); field.setMinLines(2); field.setGravity(Gravity.TOP);
        field.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        add(field, 20);

        say("Настройки", 22, true);
        box("Исправлять опечатки самой", Prefs.FIX);
        box("Показывать подсказки над клавишами", Prefs.HINTS);
        box("Показывать в подсказках перевод", Prefs.GLOSS);
        box("Вибрация при нажатии", Prefs.BUZZ);
        button("Забыть мои слова", new View.OnClickListener() { @Override public void onClick(View v) { prefs.forget(); Toast.makeText(SetupActivity.this, "Готово", Toast.LENGTH_SHORT).show(); } });

        say("Как пользоваться", 22, true);
        say("• Пробел или знак после слова исправляет опечатку. Исправление видно заранее, оно синее.\n"
            + "• Стирание сразу после исправления возвращает то, что ты набрала. Это слово клавиатура запомнит.\n"
            + "• Подержи к, п, т, н – появятся къ, кх, ку и другие звуки. Подержи гласную – с ударением.\n"
            + "• Клавиша «ŋ» меняет запись: русские буквы, транскрипция, монгольское письмо.\n"
            + "• Глобус переключает на твою обычную клавиатуру.\n"
            + "• Слова с большой буквы сами не меняются: это могут быть имена.\n"
            + "• У приложения нет доступа в интернет, всё набранное остаётся на телефоне.", 17, false);
    }
    private InputMethodManager manager() { return (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE); }
    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) refresh(); }
    @Override protected void onResume() { super.onResume(); refresh(); }
    private void refresh() {
        boolean on = false;
        for (InputMethodInfo i : manager().getEnabledInputMethodList()) if (i.getPackageName().equals(getPackageName())) on = true;
        String now = Settings.Secure.getString(getContentResolver(), Settings.Secure.DEFAULT_INPUT_METHOD);
        boolean chosen = on && now != null && now.startsWith(getPackageName() + "/");
        state.setText(chosen ? "Клавиатура включена и выбрана." : on ? "Включена. Осталось выбрать её." : "Осталось два шага.");
        paint(enable, !on); paint(choose, on && !chosen);
    }
    private void paint(Button b, boolean main) {
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(14 * dp); g.setColor(main ? colors.red : colors.key); g.setStroke(Math.round(dp), main ? colors.red : colors.line);
        b.setBackground(g); b.setTextColor(main ? 0xFFFFFFFF : colors.ink);
    }
    private void add(View v, float top) {
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        l.topMargin = Math.round(top * dp); page.addView(v, l);
    }
    private TextView say(String s, float size, boolean title) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(size); t.setTextColor(colors.ink); t.setLineSpacing(4 * dp, 1);
        if (title) t.setTypeface(Typeface.SERIF);
        add(t, title ? 28 : 8); return t;
    }
    private Button button(String s, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(s); b.setAllCaps(false); b.setTextSize(18); b.setMinHeight(Math.round(56 * dp)); b.setStateListAnimator(null); b.setOnClickListener(l);
        paint(b, false); add(b, 12); return b;
    }
    private void box(String s, final String key) {
        CheckBox c = new CheckBox(this);
        c.setText(s); c.setTextSize(17); c.setTextColor(colors.ink); c.setMinHeight(Math.round(52 * dp)); c.setChecked(prefs.on(key));
        c.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() { @Override public void onCheckedChanged(CompoundButton v, boolean on) { prefs.set(key, on); } });
        add(c, 4);
    }
}
