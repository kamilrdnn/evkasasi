package com.kamil.evkasasi;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(BiyometriPlugin.class);
        registerPlugin(SesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
