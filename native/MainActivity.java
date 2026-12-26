package com.kamil.evkasasi;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(SmsPlugin.class);
        registerPlugin(BiyometriPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
