package app.gsd.offline;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * GSD for Android. The whole app is inside the APK and is served to a WebView from
 * https://appassets.androidplatform.net/www/ by WebViewAssetLoader, which is a fixed, private origin on the device:
 * nothing goes to the internet (the app has no INTERNET permission), and the browser storage (IndexedDB, localStorage)
 * where GSD keeps your data stays the same between launches.
 * Files the app downloads (exports, backups) are saved to the phone's Downloads folder; file pickers open the
 * system file chooser.
 */
public class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/www/index.html";
    private static final int PICK = 1, MIC = 2;
    private WebView web;
    private ValueCallback<Uri[]> pending;
    private PermissionRequest micRequest;

    /** Called from the page: saves a download (base64 data) to Downloads. */
    public class Bridge {
        @JavascriptInterface
        public void save(String name, String mime, String b64) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                String safe = name == null || name.isEmpty() ? "GSD file" : name.replaceAll("[\\\\/:*?\"<>|]", "_");
                if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                    v.put(MediaStore.Downloads.MIME_TYPE, mime);
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/GSD");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new Exception("No Downloads folder");
                    try (OutputStream o = getContentResolver().openOutputStream(uri)) { o.write(data); }
                } else {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "GSD");
                    if (!dir.exists() && !dir.mkdirs()) throw new Exception("Cannot create Downloads/GSD");
                    try (FileOutputStream o = new FileOutputStream(new File(dir, safe))) { o.write(data); }
                }
                toast("Saved to Downloads/GSD: " + safe);
            } catch (Exception e) {
                toast("Could not save " + name + ": " + e.getMessage());
            }
        }
    }

    private void toast(final String s) { runOnUiThread(() -> Toast.makeText(this, s, Toast.LENGTH_LONG).show()); }

    /* Catches every download link the app clicks (blob: and data: URLs) and passes the file to the bridge. */
    /* Catches every download the app starts (blob: and data: links) and passes the file to the bridge.
       The page's security policy blocks fetch(), so blobs are remembered when their URLs are made. */
    private static final String HOOK =
        "(function(){if(window.__gsdHook)return;window.__gsdHook=1;var M=new Map(),oc=URL.createObjectURL;" +
        "URL.createObjectURL=function(b){var u=oc.call(URL,b);if(b instanceof Blob)M.set(u,b);return u};" +
        "function out(name,type,b64){GSDAndroid.save(name,type,b64)}" +
        "function send(a){var href=a.href,name=a.getAttribute('download')||'GSD file';" +
        "if(/^data:/.test(href)){var c=href.indexOf(','),head=href.slice(5,c),body=href.slice(c+1);" +
        "var type=head.split(';')[0];if(/;base64$/.test(head))out(name,type,body);" +
        "else{var bin=unescape(encodeURIComponent(decodeURIComponent(body)));out(name,type,btoa(bin))}return}" +
        "var b=M.get(href);if(!b){alert('Could not save the file');return}" +
        "var f=new FileReader();f.onload=function(){var s=String(f.result);out(name,b.type||'',s.slice(s.indexOf(',')+1))};f.readAsDataURL(b)}" +
        "document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[download]'):null;" +
        "if(!a||!/^(blob|data):/.test(a.href))return;e.preventDefault();e.stopImmediatePropagation();send(a)},true);" +
        "var ck=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){" +
        "if(this.hasAttribute('download')&&/^(blob|data):/.test(this.href)){send(this);return}return ck.call(this)};})();";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "GSDAndroid");

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/www/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                // Links to the web or mail open in the phone's own apps; GSD itself never goes online.
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { toast("No app can open this link"); }
                return true;
            }
            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) { v.evaluateJavascript(HOOK, null); }
            @Override
            public void onPageFinished(WebView v, String url) { v.evaluateJavascript(HOOK, null); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                Intent i = p.createIntent();
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                if (i.getType() == null || i.getType().isEmpty() || i.getType().contains(",") || i.getType().startsWith(".")) i.setType("*/*");
                try { startActivityForResult(i, PICK); } catch (Exception e) { pending = null; return false; }
                return true;
            }
            @Override
            public void onPermissionRequest(PermissionRequest r) {
                // Dictation asks for the microphone; nothing else is granted.
                for (String res : r.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                            r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                        } else { micRequest = r; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC); }
                        return;
                    }
                }
                r.deny();
            }
        });
        if (Build.VERSION.SDK_INT <= 28 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 3);
        }
        if (state != null) web.restoreState(state); else web.loadUrl(HOME);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == PICK && pending != null) {
            Uri[] out = null;
            if (res == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    out = new Uri[data.getClipData().getItemCount()];
                    for (int k = 0; k < out.length; k++) out[k] = data.getClipData().getItemAt(k).getUri();
                } else if (data.getData() != null) out = new Uri[]{data.getData()};
            }
            pending.onReceiveValue(out);
            pending = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] grants) {
        if (req == MIC && micRequest != null) {
            if (grants.length > 0 && grants[0] == PackageManager.PERMISSION_GRANTED) micRequest.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else micRequest.deny();
            micRequest = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
