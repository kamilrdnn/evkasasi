package com.kamil.evkasasi;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Biyometri")
public class BiyometriPlugin extends Plugin {

    @PluginMethod
    public void uygun(PluginCall call) {
        int r = BiometricManager.from(getContext()).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK);
        JSObject o = new JSObject();
        o.put("uygun", r == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(o);
    }

    @PluginMethod
    public void sor(final PluginCall call) {
        final String baslik = call.getString("baslik", "Bütçem");
        final String alt = call.getString("altBaslik", "Doğrula");
        final FragmentActivity act = getActivity();
        if (act == null) {
            call.reject("etkinlik yok");
            return;
        }
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    BiometricPrompt bp = new BiometricPrompt(act, ContextCompat.getMainExecutor(act), new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult sonuc) {
                            JSObject o = new JSObject();
                            o.put("ok", true);
                            call.resolve(o);
                        }

                        @Override
                        public void onAuthenticationError(int kod, CharSequence mesaj) {
                            JSObject o = new JSObject();
                            o.put("ok", false);
                            o.put("hata", String.valueOf(mesaj));
                            call.resolve(o);
                        }
                    });
                    BiometricPrompt.PromptInfo bilgi = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(baslik)
                        .setSubtitle(alt)
                        .setNegativeButtonText("PIN kullan")
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                        .build();
                    bp.authenticate(bilgi);
                } catch (Exception e) {
                    call.reject("biyometri acilamadi");
                }
            }
        });
    }
}
