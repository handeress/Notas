package com.handeress.notas;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int REQUEST_FILES = 712;
    private static final int REQUEST_EXPORT = 713;
    private String pendingExport;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private WebViewAssetLoader assetLoader;

    public static Intent intentFor(Context c, String mode, String id) {
        Intent i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        if (mode != null) i.putExtra("mode", mode);
        if (id != null) i.putExtra("id", id);
        return i;
    }

    private void applySystemTheme(boolean dark) {
        int status=dark?0xFF0B1220:0xFF111827;
        int navigation=dark?0xFF0B1220:0xFFF6F7FA;
        getWindow().setStatusBarColor(status);
        getWindow().setNavigationBarColor(navigation);
        View decor=getWindow().getDecorView();
        int flags=decor.getSystemUiVisibility();
        if (Build.VERSION.SDK_INT >= 23) flags=dark ? flags & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : flags | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26) flags=dark ? flags & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : flags | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        decor.setSystemUiVisibility(flags);
    }

    private String target(Intent i) {
        Uri.Builder b = new Uri.Builder().scheme("https").authority(HOST).appendPath("assets").appendPath("index.html");
        String mode = i == null ? null : i.getStringExtra("mode");
        String id = i == null ? null : i.getStringExtra("id");
        if (mode != null && (mode.equals("new") || mode.equals("search"))) b.appendQueryParameter("mode", mode);
        if (id != null && id.matches("[a-zA-Z0-9-]{1,80}")) b.appendQueryParameter("id", id);
        return b.build().toString();
    }

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemTheme(false);
        assetLoader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web = new WebView(this);
        web.setBackgroundColor(0xFFFFFFFF);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new BrowserBridge(), "NotasAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent chooser = new Intent(Intent.ACTION_GET_CONTENT);
                chooser.addCategory(Intent.CATEGORY_OPENABLE);
                chooser.setType("*/*");
                chooser.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(chooser,"Selecciona archivos"), REQUEST_FILES); }
                catch (Exception e) {fileCallback.onReceiveValue(null);fileCallback=null;return false;}
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(target(getIntent()));
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (web != null) {
            String t = target(intent);
            String js = "Promise.resolve(window.saveEditorImmediate && saveEditorImmediate()).finally(()=>{window.location.href="+org.json.JSONObject.quote(t)+"})";
            web.evaluateJavascript(js, null);
        }
    }

    @Override protected void onPause() {
        super.onPause();
        if (web != null) web.evaluateJavascript("if(window.saveEditorImmediate) saveEditorImmediate()",null);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if (requestCode == REQUEST_EXPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExport != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out == null) throw new java.io.IOException("Sin acceso al archivo");
                    out.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                    Toast.makeText(this, "Copia de seguridad guardada", Toast.LENGTH_SHORT).show();
                } catch (Exception e) { Toast.makeText(this, "No se pudo guardar: " + e.getMessage(), Toast.LENGTH_LONG).show(); }
            }
            pendingExport = null;
            return;
        }
        if (requestCode != REQUEST_FILES || fileCallback == null) return;
        Uri[] chosen = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                ClipData clip = data.getClipData();
                chosen = new Uri[clip.getItemCount()];
                for (int a=0; a<clip.getItemCount(); a++) chosen[a] = clip.getItemAt(a).getUri();
            } else if (data.getData()!=null) chosen = new Uri[]{data.getData()};
        }
        fileCallback.onReceiveValue(chosen);
        fileCallback=null;
    }

    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        String script = "(function(){" +
            "const dialog=document.querySelector('dialog[open]');" +
            "if(dialog){dialog.close();return 'handled'}" +
            "const w=document.getElementById('workspace');" +
            "if(w&&w.classList.contains('editing')){" +
            "Promise.resolve(window.saveEditorImmediate&&saveEditorImmediate()).finally(()=>w.classList.remove('editing'));" +
            "return 'handled'}" +
            "return 'finish'})()";
        web.evaluateJavascript(script, result -> {
            if ("\"finish\"".equals(result)) finish();
        });
    }

    public class BrowserBridge {
        @JavascriptInterface public void exportText(String filename, String mime, String content) {
            runOnUiThread(() -> {
                pendingExport = content;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime != null && !mime.isEmpty() ? mime : "application/json");
                i.putExtra(Intent.EXTRA_TITLE, filename);
                try { startActivityForResult(i, REQUEST_EXPORT); }
                catch (Exception e) { pendingExport = null; Toast.makeText(MainActivity.this, "No se pudo abrir el selector de archivos", Toast.LENGTH_LONG).show(); }
            });
        }
        @JavascriptInterface public void updateWidgetNotes(String notesJson) {
            try {
                JSONArray arr = new JSONArray(notesJson);
                if (arr.length()>60) return;
                getSharedPreferences("notes_widget",MODE_PRIVATE).edit().putString("recent",arr.toString()).apply();
                NotesWidgetProvider.updateAll(MainActivity.this);
            } catch (Exception ignored) {}
        }
        @JavascriptInterface public void copyText(String value) {
            runOnUiThread(() -> {
                ClipboardManager mgr=(ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
                mgr.setPrimaryClip(ClipData.newPlainText("Nota",value));
                Toast.makeText(MainActivity.this,"Nota copiada",Toast.LENGTH_SHORT).show();
            });
        }
        @JavascriptInterface public void setSystemTheme(String theme) {
            runOnUiThread(() -> applySystemTheme("dark".equalsIgnoreCase(theme)));
        }
        @JavascriptInterface public void showKeyboard() {
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                web.evaluateJavascript("document.getElementById('search').focus()",null);
                ((InputMethodManager)getSystemService(Context.INPUT_METHOD_SERVICE)).showSoftInput(web, InputMethodManager.SHOW_IMPLICIT);
            }, 180);
        }
    }
}
