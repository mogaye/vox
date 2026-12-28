package com.vox.audio

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(VoxAudioPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
