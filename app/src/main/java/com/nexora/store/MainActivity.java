package com.nexora.store;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.BitmapFactory;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

public class MainActivity extends Activity {
    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private FrameLayout splash;
    private View progressFill;
    private FrameLayout progressTrack;
    private TextView percentText;

    private int dp(float value) {
        return (int)(value * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable rounded(int color, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        return d;
    }

    private void updateProgress(int progress) {
        progress = Math.max(0, Math.min(100, progress));
        percentText.setText(progress + "%");

        final int p = progress;
        progressTrack.post(() -> {
            int width = progressTrack.getWidth() * p / 100;
            FrameLayout.LayoutParams params =
                new FrameLayout.LayoutParams(width, -1, Gravity.LEFT);
            progressFill.setLayoutParams(params);
        });

        if (progress >= 100) {
            splash.animate().alpha(0f).setDuration(350)
                .withEndAction(() -> splash.setVisibility(View.GONE))
                .start();
        }
    }

    private void createSplash(FrameLayout root) {
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER);
        content.setPadding(dp(35), dp(20), dp(35), dp(20));

        ImageView logo = new ImageView(this);
        try {
            logo.setImageBitmap(BitmapFactory.decodeStream(
                getAssets().open("reze/logos/h7.png")));
        } catch (Exception ignored) {}

        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        LinearLayout.LayoutParams logoParams =
            new LinearLayout.LayoutParams(dp(112), dp(112));
        logoParams.bottomMargin = dp(20);
        content.addView(logo, logoParams);

        TextView title = new TextView(this);
        title.setText("NEXORA STORE");
        title.setTextColor(Color.WHITE);
        title.setTextSize(24);
        title.setGravity(Gravity.CENTER);
        title.setLetterSpacing(0.08f);
        title.setTypeface(null, 1);
        content.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Uygulama hazırlanıyor...");
        subtitle.setTextColor(Color.LTGRAY);
        subtitle.setTextSize(13);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subParams =
            new LinearLayout.LayoutParams(-2, -2);
        subParams.topMargin = dp(9);
        subParams.bottomMargin = dp(22);
        content.addView(subtitle, subParams);

        percentText = new TextView(this);
        percentText.setText("0%");
        percentText.setTextColor(Color.rgb(0, 229, 255));
        percentText.setTextSize(17);
        percentText.setGravity(Gravity.CENTER);
        percentText.setTypeface(null, 1);
        LinearLayout.LayoutParams percentParams =
            new LinearLayout.LayoutParams(-1, -2);
        percentParams.bottomMargin = dp(9);
        content.addView(percentText, percentParams);

        progressTrack = new FrameLayout(this);
        progressTrack.setBackground(rounded(
            Color.rgb(35, 48, 72), 30));

        progressFill = new View(this);
        progressFill.setBackground(rounded(
            Color.rgb(0, 210, 255), 30));
        progressTrack.addView(progressFill,
            new FrameLayout.LayoutParams(0, -1));

        content.addView(progressTrack,
            new LinearLayout.LayoutParams(-1, dp(11)));


        splash = new FrameLayout(this);
        splash.setBackgroundColor(Color.rgb(8, 11, 24));
        splash.addView(content, new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER));
        root.addView(splash, new FrameLayout.LayoutParams(-1, -1));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setStatusBarColor(Color.rgb(8, 11, 24));
        getWindow().setNavigationBarColor(Color.rgb(8, 11, 24));

        FrameLayout root = new FrameLayout(this);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(8, 11, 24));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(
            WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/",
                new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        webView.setWebViewClient(new WebViewClientCompat() {
            @Override
            public WebResourceResponse shouldInterceptRequest(
                WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(
                WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();

                if ("appassets.androidplatform.net".equals(uri.getHost())) {
                    return false;
                }

                if ("https".equalsIgnoreCase(uri.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {}
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int progress) {
                updateProgress(progress);
            }
        });

        root.addView(webView,
            new FrameLayout.LayoutParams(-1, -1));

        createSplash(root);
        setContentView(root);

        webView.loadUrl(
            "https://appassets.androidplatform.net/assets/index.html");
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
