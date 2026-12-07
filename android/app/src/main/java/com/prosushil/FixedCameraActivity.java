
package com.prosushil;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.google.common.util.concurrent.ListenableFuture;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class FixedCameraActivity extends Activity {

    private static final int CAMERA_PERMISSION_REQUEST = 1001;

    private PreviewView previewView;
    private ImageCapture imageCapture;
    private ExecutorService cameraExecutor;
    private boolean capturing = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        cameraExecutor = Executors.newSingleThreadExecutor();

        createCameraUI();

        if (ContextCompat.checkSelfPermission(
                this, Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED) {
            startCamera();
        } else {
            ActivityCompat.requestPermissions(
                    this,
                    new String[]{Manifest.permission.CAMERA},
                    CAMERA_PERMISSION_REQUEST
            );
        }
    }

    private void createCameraUI() {
        FrameLayout root = new FrameLayout(this);

        previewView = new PreviewView(this);
        previewView.setImplementationMode(
                PreviewView.ImplementationMode.COMPATIBLE
        );
        previewView.setScaleType(PreviewView.ScaleType.FILL_CENTER);

        root.addView(previewView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        Button captureButton = new Button(this);
        captureButton.setText("CAPTURE PHOTO");
        captureButton.setTextSize(16);
        captureButton.setAllCaps(false);

        FrameLayout.LayoutParams buttonParams =
                new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                );

        buttonParams.gravity = Gravity.BOTTOM;
        buttonParams.setMargins(32, 0, 32, 40);

        root.addView(captureButton, buttonParams);

        captureButton.setOnClickListener(v -> takePhoto());

        Button cancelButton = new Button(this);
        cancelButton.setText("Cancel");
        cancelButton.setAllCaps(false);

        FrameLayout.LayoutParams cancelParams =
                new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                );

        cancelParams.gravity = Gravity.TOP | Gravity.START;
        cancelParams.setMargins(12, 20, 0, 0);

        root.addView(cancelButton, cancelParams);
        cancelButton.setOnClickListener(v -> finish());

        setContentView(root);
    }

    private void startCamera() {
        ListenableFuture<ProcessCameraProvider> cameraProviderFuture =
                ProcessCameraProvider.getInstance(this);

        cameraProviderFuture.addListener(() -> {
            try {
                ProcessCameraProvider cameraProvider =
                        cameraProviderFuture.get();

                Preview preview = new Preview.Builder().build();

                imageCapture = new ImageCapture.Builder()
                        .setCaptureMode(
                                ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY
                        )
                        .setTargetRotation(
                                previewView.getDisplay().getRotation()
                        )
                        .build();

                CameraSelector selector =
                        CameraSelector.DEFAULT_BACK_CAMERA;

                preview.setSurfaceProvider(
                        previewView.getSurfaceProvider()
                );

                cameraProvider.unbindAll();

                Camera camera = cameraProvider.bindToLifecycle(
                        this,
                        selector,
                        preview,
                        imageCapture
                );

                // Lock camera to 1x magnification.
                camera.getCameraControl().setZoomRatio(1.0f);

                // No pinch listener or zoom controls are added.

            } catch (Exception e) {
                Toast.makeText(
                        this,
                        "Unable to start camera: " + e.getMessage(),
                        Toast.LENGTH_LONG
                ).show();

                setResult(Activity.RESULT_CANCELED);
                finish();
            }
        }, ContextCompat.getMainExecutor(this));
    }

    private void takePhoto() {
        if (capturing || imageCapture == null) return;

        capturing = true;

        File photoFile = new File(
                getCacheDir(),
                "mr_visit_" + System.currentTimeMillis() + ".jpg"
        );

        ImageCapture.OutputFileOptions options =
                new ImageCapture.OutputFileOptions.Builder(photoFile)
                        .build();

        imageCapture.takePicture(
                options,
                ContextCompat.getMainExecutor(this),
                new ImageCapture.OnImageSavedCallback() {
                    @Override
                    public void onImageSaved(
                            @NonNull ImageCapture.OutputFileResults result
                    ) {
                        cameraExecutor.execute(() -> {
                            try {
                                String base64 = compressAndEncode(photoFile);

                                Intent data = new Intent();
                                data.putExtra("imageBase64", base64);

                                runOnUiThread(() -> {
                                    setResult(Activity.RESULT_OK, data);
                                    finish();
                                });

                            } catch (Exception e) {
                                runOnUiThread(() -> {
                                    capturing = false;
                                    Toast.makeText(
                                            FixedCameraActivity.this,
                                            "Photo processing failed",
                                            Toast.LENGTH_LONG
                                    ).show();
                                });
                            } finally {
                                // The returned image is already encoded.
                                // Delete the temporary camera file.
                                // (The file is no longer needed.)
                            }
                        });
                    }

                    @Override
                    public void onError(
                            @NonNull ImageCaptureException exception
                    ) {
                        capturing = false;

                        Toast.makeText(
                                FixedCameraActivity.this,
                                "Photo capture failed",
                                Toast.LENGTH_LONG
                        ).show();
                    }
                }
        );
    }

    private String compressAndEncode(File file) throws IOException {
        Bitmap original = BitmapFactory.decodeFile(file.getAbsolutePath());

        if (original == null) {
            throw new IOException("Unable to decode captured image");
        }

        int maxDimension = 1600;
        int width = original.getWidth();
        int height = original.getHeight();

        float scale = Math.min(
                1f,
                (float) maxDimension / Math.max(width, height)
        );

        Bitmap resized = original;

        if (scale < 1f) {
            resized = Bitmap.createScaledBitmap(
                    original,
                    Math.round(width * scale),
                    Math.round(height * scale),
                    true
            );
            original.recycle();
        }

        ByteArrayOutputStream output = new ByteArrayOutputStream();
        resized.compress(Bitmap.CompressFormat.JPEG, 78, output);

        if (resized != original) {
            resized.recycle();
        }

        byte[] bytes = output.toByteArray();
        output.close();

        file.delete();

        return Base64.encodeToString(bytes, Base64.NO_WRAP);
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode,
            @NonNull String[] permissions,
            @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(
                requestCode, permissions, grantResults
        );

        if (requestCode == CAMERA_PERMISSION_REQUEST) {
            if (grantResults.length > 0 &&
                    grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                startCamera();
            } else {
                Toast.makeText(
                        this,
                        "Camera permission is required",
                        Toast.LENGTH_LONG
                ).show();

                setResult(Activity.RESULT_CANCELED);
                finish();
            }
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();

        if (cameraExecutor != null) {
            cameraExecutor.shutdown();
        }
    }
}
