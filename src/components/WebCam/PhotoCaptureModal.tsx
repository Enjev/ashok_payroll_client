import { IMAGE_ACCEPT } from "../../utils/uploadPolicy";
import React, { useState } from 'react';
import { Modal, Button, Space, Row, Col, Empty, Card } from 'antd';
import { CameraOutlined, UploadOutlined } from '@ant-design/icons';
import CameraCapture from './CameraCapture';
import './PhotoCaptureModal.css';

interface PhotoCaptureModalProps {
  isOpen: boolean;
  onPhotoCapture: (file: File) => void;
  onCancel: () => void;
}

type CaptureMode = 'menu' | 'camera';

export const PhotoCaptureModal: React.FC<PhotoCaptureModalProps> = ({
  isOpen,
  onPhotoCapture,
  onCancel,
}) => {
  const [mode, setMode] = useState<CaptureMode>('menu');

  const handleCameraCapture = (file: File) => {
    onPhotoCapture(file);
    handleCancel();
  };

  const handleCancel = () => {
    setMode('menu');
    onCancel();
  };

  const handleBackToMenu = () => {
    setMode('menu');
  };

  const handleUploadClick = () => {
    document.getElementById('photo-input')?.click();
  };

  return (
    <Modal
      title={mode === 'menu' ? 'Capture Employee Photo' : 'Take Photo'}
      open={isOpen}
      onCancel={handleCancel}
      footer={null}
      width={mode === 'menu' ? 600 : 700}
      centered
      styles={{ body: { padding: mode === 'menu' ? '40px 20px' : '20px' } }}
    >
      {mode === 'menu' && (
        <div className="photo-capture-menu">
          <Row gutter={[16, 16]} justify="center">
            <Col xs={24} sm={12}>
              <Card
                hoverable
                className="capture-option-card"
                onClick={() => setMode('camera')}
              >
                <div className="option-content">
                  <CameraOutlined className="option-icon" />
                  <h3>Take Photo</h3>
                  <p>Capture a photo using your camera</p>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={12}>
              <Card
                hoverable
                className="capture-option-card"
                onClick={handleUploadClick}
              >
                <div className="option-content">
                  <UploadOutlined className="option-icon" />
                  <h3>Upload Photo</h3>
                  <p>Choose a photo from your device</p>
                </div>
              </Card>
            </Col>
          </Row>
          <input
            type="file"
            id="photo-input"
            accept={IMAGE_ACCEPT}
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onPhotoCapture(file);
                handleCancel();
              }
            }}
          />
        </div>
      )}

      {mode === 'camera' && (
        <div>
          <CameraCapture
            onCapture={handleCameraCapture}
            onCancel={handleBackToMenu}
          />
        </div>
      )}
    </Modal>
  );
};

export default PhotoCaptureModal;
