/**
 * LombokUnram React Examples
 * 
 * Real-world React components using LombokUnram
 */

// Example 1: QR Code Scanner Component
import React, { useEffect, useRef, useState } from 'react';
import { QRScanner } from 'lombokuunram';

export function QRCodeScanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [result, setResult] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!scanning || !videoRef.current) return;

    const scanner = new QRScanner({
      video: videoRef.current,
      canvas: canvasRef.current,
      width: 640,
      height: 480,
      fps: 30
    });

    scanner.on('detect', (data) => {
      setResult(data.text);
      // Play success sound, etc
    });

    scanner.on('error', (err) => console.error('Scanner error:', err));

    scanner.start();

    return () => scanner.stop();
  }, [scanning]);

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto' }}>
      <h1>📱 QR Code Scanner</h1>

      <video
        ref={videoRef}
        style={{
          width: '100%',
          border: '2px solid #ccc',
          borderRadius: '8px',
          display: scanning ? 'block' : 'none'
        }}
      />

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <button
        onClick={() => setScanning(!scanning)}
        style={{
          width: '100%',
          padding: '12px',
          fontSize: '16px',
          marginTop: '16px',
          background: scanning ? '#ef4444' : '#22c55e'
        }}
      >
        {scanning ? '🛑 Stop Scanning' : '▶️ Start Scanning'}
      </button>

      {result && (
        <div style={{
          marginTop: '20px',
          padding: '16px',
          background: '#f0fdf4',
          borderRadius: '8px',
          border: '2px solid #22c55e'
        }}>
          <h3>✅ QR Code Detected</h3>
          <p><strong>Text:</strong> {result}</p>
          <button onClick={() => {
            navigator.clipboard.writeText(result);
          }}>
            📋 Copy to Clipboard
          </button>
        </div>
      )}
    </div>
  );
}

// Example 2: Document Scanner Component
export function DocumentScanner() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canvasRef.current) return;

    const img = new Image();
    img.onload = async () => {
      const ctx = canvasRef.current!.getContext('2d');
      if (!ctx) return;

      canvasRef.current.width = img.width;
      canvasRef.current.height = img.height;
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, img.width, img.height);

      // Process: Grayscale → Canny → Homography → Output
      // (In real implementation, use LombokUnram functions)

      setPreview(canvasRef.current.toDataURL());
    };

    img.src = URL.createObjectURL(file);
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h1>📄 Document Scanner</h1>

      <input
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        style={{ marginBottom: '20px' }}
      />

      <canvas ref={canvasRef} style={{ maxWidth: '100%', border: '1px solid #ddd' }} />

      {preview && (
        <div style={{ marginTop: '20px' }}>
          <h3>✅ Scanned Document</h3>
          <img src={preview} alt="Scanned" style={{ maxWidth: '100%' }} />
          <button onClick={() => {
            const a = document.createElement('a');
            a.href = preview;
            a.download = 'scanned-document.png';
            a.click();
          }}>
            📥 Download Scan
          </button>
        </div>
      )}
    </div>
  );
}

// Example 3: Feature Matching Component
export function FeatureMatcher() {
  const [result, setResult] = useState<{ matches: number; score: number } | null>(null);

  const handleMatch = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const img1 = formData.get('image1') as File;
    const img2 = formData.get('image2') as File;

    if (!img1 || !img2) return;

    // In real implementation:
    // const buf1 = await loadImage(img1);
    // const buf2 = await loadImage(img2);
    // const features1 = detectORB(buf1);
    // const features2 = detectORB(buf2);
    // const matches = matchORB(features1, features2);

    setResult({
      matches: 23,
      score: 0.87
    });
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto' }}>
      <h1>🔗 Feature Matcher</h1>

      <form onSubmit={handleMatch}>
        <div style={{ marginBottom: '16px' }}>
          <label>Image 1:</label>
          <input type="file" name="image1" accept="image/*" required />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label>Image 2:</label>
          <input type="file" name="image2" accept="image/*" required />
        </div>

        <button type="submit" style={{ width: '100%', padding: '12px' }}>
          🔍 Find Matches
        </button>
      </form>

      {result && (
        <div style={{
          marginTop: '20px',
          padding: '16px',
          background: '#eff6ff',
          borderRadius: '8px'
        }}>
          <h3>✅ Matching Complete</h3>
          <p><strong>Matches found:</strong> {result.matches}</p>
          <p><strong>Average confidence:</strong> {(result.score * 100).toFixed(1)}%</p>
        </div>
      )}
    </div>
  );
}
