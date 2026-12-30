package com.ragebaitlabs.deadweight;

import android.app.Activity;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Shows the game page from the app's own files. No internet permission, so it always runs offline. */
public class MainActivity extends Activity {
    private WebView web;

    public class Phone {
        private final Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);

        @JavascriptInterface public boolean can() { return v != null && v.hasVibrator(); }

        /** times and strengths are comma lists of the same length, strength 0 is a pause. */
        @JavascriptInterface public void buzz(String times, String strengths) {
            if (!can()) return;
            String[] t = times.split(","), s = strengths.split(",");
            long[] ms = new long[t.length];
            int[] amp = new int[t.length];
            long total = 0;
            for (int i = 0; i < t.length; i++) { ms[i] = Long.parseLong(t[i]); amp[i] = Integer.parseInt(s[i]); total += ms[i]; }
            if (total == 0) return;
            v.vibrate(VibrationEffect.createWaveform(ms, amp, -1),
                    new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).build());
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(x -> true);
        web.addJavascriptInterface(new Phone(), "Phone");
        android.widget.FrameLayout f = new android.widget.FrameLayout(this);
        f.setBackgroundColor(Color.BLACK);
        f.addView(web);
        // Keep the page clear of the camera cutout and the system bars.
        f.setOnApplyWindowInsetsListener((view, in) -> {
            view.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        setContentView(f);
        // Hand out the app's own files under a made-up address, so the page can open level files with fetch.
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String path = r.getUrl().getPath().substring(1);
                String type = path.endsWith(".json") ? "application/json" : path.endsWith(".ttf") ? "font/ttf" : "text/html";
                try {
                    if (!"game.invalid".equals(r.getUrl().getHost())) throw new java.io.IOException();
                    return new WebResourceResponse(type, "utf-8", getAssets().open(path));
                } catch (java.io.IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new java.io.ByteArrayInputStream(new byte[0]));
                }
            }
        });
        web.loadUrl("https://game.invalid/index.html");
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.goBack && goBack()", r -> { if (!"true".equals(r)) finish(); });
    }
}
