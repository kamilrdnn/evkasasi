package com.kamil.evkasasi;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {

    private static final String IZINLI_ADRES = "https://github.com/kamilrdnn/evkasasi/releases/download/";

    @PluginMethod
    public void guncelle(final PluginCall call) {
        final String adres = call.getString("url");
        if (adres == null || !adres.startsWith(IZINLI_ADRES)) {
            call.reject("Gecersiz adres");
            return;
        }
        final Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
            Intent ayar = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
            ayar.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(ayar);
            call.reject("izin");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    File klasor = new File(ctx.getCacheDir(), "guncelleme");
                    klasor.mkdirs();
                    File dosya = new File(klasor, "Ev-Kasasi.apk");
                    if (dosya.exists()) {
                        dosya.delete();
                    }
                    HttpURLConnection baglanti = (HttpURLConnection) new URL(adres).openConnection();
                    baglanti.setConnectTimeout(15000);
                    baglanti.setReadTimeout(30000);
                    baglanti.setInstanceFollowRedirects(true);
                    baglanti.connect();
                    if (baglanti.getResponseCode() != 200) {
                        throw new Exception("HTTP " + baglanti.getResponseCode());
                    }
                    long toplam = baglanti.getContentLength();
                    InputStream girdi = baglanti.getInputStream();
                    FileOutputStream cikti = new FileOutputStream(dosya);
                    try {
                        byte[] tampon = new byte[65536];
                        long inen = 0;
                        int son = -1;
                        int n;
                        while ((n = girdi.read(tampon)) > 0) {
                            cikti.write(tampon, 0, n);
                            inen += n;
                            if (toplam > 0) {
                                int yuzde = (int) (inen * 100 / toplam);
                                if (yuzde != son) {
                                    son = yuzde;
                                    JSObject o = new JSObject();
                                    o.put("yuzde", yuzde);
                                    notifyListeners("ilerleme", o);
                                }
                            }
                        }
                    } finally {
                        cikti.close();
                        girdi.close();
                    }
                    Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", dosya);
                    Intent kur = new Intent(Intent.ACTION_VIEW);
                    kur.setDataAndType(uri, "application/vnd.android.package-archive");
                    kur.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(kur);
                    call.resolve();
                } catch (Exception e) {
                    call.reject("Indirilemedi: " + e.getMessage());
                }
            }
        }).start();
    }
}
