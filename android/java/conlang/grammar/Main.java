package conlang.grammar;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.io.OutputStream;

/** Показывает страницу из assets. Работа хранится в localStorage этого приложения. */
public class Main extends Activity {
    static final String HOME = "file:///android_asset/index.html";
    static final int SAVE = 1, OPEN = 2;
    static byte[] file;                                  // ждёт, пока человек выберет место; переживает пересоздание окна
    WebView web;
    ValueCallback<Uri[]> chosen;                         // страница ждёт файл, который выберет человек

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        web.setBackgroundColor(getResources().getColor(R.color.bg, getTheme()));
        web.addJavascriptInterface(new Phone(), "Phone");
        web.setWebViewClient(new WebViewClient() {
            // Внешние ссылки (WALS и другие источники) открывает браузер, а не само приложение
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("file:///android_asset/")) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException e) {
                    // браузера нет, остаёмся на странице
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // Кнопка «Открыть файл»
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> answer, FileChooserParams params) {
                if (chosen != null) chosen.onReceiveValue(null);
                chosen = answer;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(i, OPEN);
                } catch (ActivityNotFoundException e) {
                    chosen = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    // Человек выбрал, куда сохранить файл
    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == OPEN) {
            if (chosen != null) chosen.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[] {data.getData()} : null);
            chosen = null;
            return;
        }
        if (code != SAVE) return;
        boolean ok = false;
        if (result == RESULT_OK && data != null && data.getData() != null && file != null) {
            try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "w")) {
                out.write(file);
                ok = true;
            } catch (IOException | RuntimeException e) {
                // страница скажет, что файл не сохранён
            }
        }
        file = null;
        web.evaluateJavascript("window.fileSaved && fileSaved(" + ok + ")", null);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    public class Phone {
        @JavascriptInterface
        public void save(final String name, final String base64) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    file = Base64.decode(base64, Base64.DEFAULT);
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(name.endsWith(".json") ? "application/json" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
                    i.putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(i, SAVE);
                    } catch (ActivityNotFoundException e) {
                        file = null;
                        web.evaluateJavascript("window.fileSaved && fileSaved(false)", null);
                    }
                }
            });
        }

        @JavascriptInterface
        public void copy(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("text", text));
                }
            });
        }
    }
}
