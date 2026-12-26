package com.kamil.evkasasi;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import org.json.JSONArray;

@CapacitorPlugin(
    name = "Sms",
    permissions = { @Permission(strings = { Manifest.permission.RECEIVE_SMS }, alias = "sms") }
)
public class SmsPlugin extends Plugin {

    /** Kuyruktaki SMS'leri doner ve kuyrugu bosaltir. */
    @PluginMethod
    public void kuyruk(PluginCall call) {
        try {
            SharedPreferences sp = getContext().getSharedPreferences(SmsReceiver.TERCIH, Context.MODE_PRIVATE);
            String s;
            synchronized (SmsReceiver.class) {
                s = sp.getString(SmsReceiver.ANAHTAR, "[]");
                sp.edit().putString(SmsReceiver.ANAHTAR, "[]").apply();
            }
            JSObject o = new JSObject();
            o.put("liste", new JSArray(new JSONArray(s).toString()));
            call.resolve(o);
        } catch (Exception e) {
            call.reject("kuyruk okunamadi");
        }
    }
}
