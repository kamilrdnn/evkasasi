package com.kamil.evkasasi;

import android.app.Activity;
import android.content.Intent;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;

/** Telefonun kendi ses tanima ekranini acar (ek izin gerekmez), duyulan metni doner. */
@CapacitorPlugin(name = "Ses")
public class SesPlugin extends Plugin {

    @PluginMethod
    public void dinle(PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "tr-TR");
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Harcamanı söyle");
        try {
            startActivityForResult(call, i, "sonuc");
        } catch (Exception e) {
            call.reject("desteklenmiyor");
        }
    }

    @ActivityCallback
    private void sonuc(PluginCall call, ActivityResult sonuc) {
        if (call == null) return;
        if (sonuc.getResultCode() == Activity.RESULT_OK && sonuc.getData() != null) {
            ArrayList<String> liste = sonuc.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            JSObject o = new JSObject();
            o.put("metin", (liste != null && !liste.isEmpty()) ? liste.get(0) : "");
            call.resolve(o);
        } else {
            call.reject("iptal");
        }
    }
}
