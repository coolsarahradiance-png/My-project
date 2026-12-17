package ru.chemsession;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage: прогресс, XP, серия
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient());
        setContentView(web);
        if (state != null) web.restoreState(state);
        else web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    // Кнопка «Назад»: закрывает диалог / предлагает выйти из урока, иначе выходит из приложения
    @Override
    public void onBackPressed() {
        String js = "(function(){var d=document.getElementById('dlg');if(d&&!d.hidden){d.hidden=true;return 1}"
                + "var l=document.getElementById('ls');if(l&&!l.hidden){document.getElementById('lx').click();return 1}return 0})()";
        web.evaluateJavascript(js, r -> { if (!"1".equals(r)) finish(); });
    }
}
