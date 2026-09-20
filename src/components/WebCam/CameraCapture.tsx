import React, { useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Button, Space, Spin } from 'antd';
import { CameraOutlined, UndoOutlined } from '@ant-design/icons';
import './CameraCapture.css';
import toastService from '../../utils/toastService';

interface CameraCaptureProps {
  onCapture: (file: File) => void;
  onCancel: () => void;
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, onCancel }) => {
  const webcamRef = useRef<Webcam>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const capture = async () => {
    try {
      setLoading(true);
      const imageSrc = webcamRef.current?.getScreenshot();
      if (imageSrc) {
        setCapturedImage(imageSrc);
      } else {
        toastService.error('Failed to capture photo');
      }
    } catch (error) {
      toastService.error('Error capturing photo');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const confirmCapture = async () => {
    try {
      setLoading(true);
      if (capturedImage) {
        // Convert base64 to File
        const res = await fetch(capturedImage);
        const blob = await res.blob();
        const file = new File([blob], `camera-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
        onCapture(file);
        toastService.success('Photo captured successfully');
      }
    } catch (error) {
      toastService.error('Failed to process photo');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const retake = () => {
    setCapturedImage(null);
  };

  const handleUserMediaError = (error: any) => {
    console.error('Camera error:', error);
    if (error.name === 'NotAllowedError') {
      setCameraError('Camera permission denied. Please allow camera access in your browser settings.');
    } else if (error.name === 'NotFoundError') {
      setCameraError('No camera found on your device.');
    } else {
      setCameraError('Unable to access camera. Please check your browser permissions.');
    }
  };

  if (cameraError) {
    return (
      <div className="camera-capture-error">
        <p>{cameraError}</p>
        <Button onClick={onCancel}>Close</Button>
      </div>
    );
  }

  return (
    <Spin spinning={loading}>
      <div className="camera-capture-container">
        {!capturedImage ? (
          <div className="camera-live">
            <Webcam
              ref={webcamRef}
              audio={false}
              screenshotFormat="image/jpeg"
              screenshotQuality={0.95}
              width="100%"
              videoConstraints={{
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user',
              }}
              onUserMediaError={handleUserMediaError}
              className="webcam-video"
            />
            <div className="camera-actions">
              <Space>
                <Button
                  type="primary"
                  size="large"
                  icon={<CameraOutlined />}
                  onClick={capture}
                  loading={loading}
                >
                  Capture Photo
                </Button>
                <Button size="large" onClick={onCancel}>
                  Cancel
                </Button>
              </Space>
            </div>
          </div>
        ) : (
          <div className="camera-preview">
            <img src={capturedImage} alt="Captured" className="preview-image" />
            <div className="camera-actions">
              <Space>
                <Button
                  type="primary"
                  size="large"
                  onClick={confirmCapture}
                  loading={loading}
                >
                  Confirm & Use Photo
                </Button>
                <Button
                  size="large"
                  icon={<UndoOutlined />}
                  onClick={retake}
                  loading={loading}
                >
                  Retake
                </Button>
              </Space>
            </div>
          </div>
        )}
      </div>
    </Spin>
  );
};

export default CameraCapture;
