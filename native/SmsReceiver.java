package com.kamil.evkasasi;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/** Banka benzeri SMS'leri (gonderen adi harf iceren veya kisa kod + tutar "123,45 TL") cihazda kuyruga yazar. Hicbir yere gonderilmez. */
public class SmsReceiver extends BroadcastReceiver {
    static final String TERCIH = "butcem_sms";
    static final String ANAHTAR = "kuyruk";
    private static final Pattern TUTAR = Pattern.compile("(?s).*\\d[\\d.]*,\\d{2}\\s*(TL|₺|TRY).*", Pattern.CASE_INSENSITIVE);
    private static final Pattern TELEFON = Pattern.compile("^\\+?\\d{10,}$");

    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
            SmsMessage[] parcalar = Telephony.Sms.Intents.getMessagesFromIntent(intent);
            if (parcalar == null || parcalar.length == 0) return;
            StringBuilder govde = new StringBuilder();
            String gonderen = parcalar[0].getOriginatingAddress();
            for (SmsMessage p : parcalar) govde.append(p.getMessageBody());
            String metin = govde.toString();
            if (gonderen == null || TELEFON.matcher(gonderen).matches()) return; // kisisel numaralari alma
            if (!TUTAR.matcher(metin).matches()) return;
            SharedPreferences sp = ctx.getSharedPreferences(TERCIH, Context.MODE_PRIVATE);
            synchronized (SmsReceiver.class) {
                JSONArray liste = new JSONArray(sp.getString(ANAHTAR, "[]"));
                JSONObject o = new JSONObject();
                o.put("g", gonderen);
                o.put("m", metin);
                o.put("t", System.currentTimeMillis());
                liste.put(o);
                while (liste.length() > 100) liste.remove(0);
                sp.edit().putString(ANAHTAR, liste.toString()).apply();
            }
        } catch (Exception e) {
            // sessizce gec
        }
    }
}
