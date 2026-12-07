
package com.prosushil;

import android.app.Activity;
import android.content.Intent;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.ActivityCallback;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FixedCamera")
public class FixedCameraPlugin extends Plugin {

    @PluginMethod
    public void capture(PluginCall call) {
        Intent intent = new Intent(
                getContext(),
                FixedCameraActivity.class
        );

        startActivityForResult(
                call,
                intent,
                "handleCameraResult"
        );
    }

    @ActivityCallback
    private void handleCameraResult(
            PluginCall call,
            ActivityResult result
    ) {
        if (call == null) return;

        if (result.getResultCode() != Activity.RESULT_OK ||
                result.getData() == null) {
            call.reject("Camera capture cancelled");
            return;
        }

        String base64 = result.getData()
                .getStringExtra("imageBase64");

        if (base64 == null || base64.isEmpty()) {
            call.reject("No image returned from camera");
            return;
        }

        JSObject response = new JSObject();
        response.put("dataUrl", "data:image/jpeg;base64," + base64);

        call.resolve(response);
    }
}
