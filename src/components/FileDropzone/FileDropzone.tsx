import React from "react";
import { Upload, Typography, Card } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import "./FileDropzone.css";

interface FileDropzoneProps {
    onDrop: (files: File[]) => void;
    fileName?: string;
    label?: string;
    existingFileName?: string;
    error?: string;
}

const { Dragger } = Upload;

const FileDropzone: React.FC<FileDropzoneProps> = ({ onDrop, fileName, label, existingFileName, error }) => {
    const uploadProps = {
        name: "file",
        multiple: false,
        accept: ".pdf,.jpg,.jpeg,.png,.webp",
        showUploadList: false,
        customRequest: (options: any) => {
            onDrop([options.file as File]);
            if (options.onSuccess) options.onSuccess("ok");
        },
    };

    return (
        <Card className="file-dropzone">
            <Dragger {...uploadProps} className={"file-dropzone"}>
                <p className="ant-upload-drag-icon">
                    <InboxOutlined />
                </p>
                <span className="file-dropzone__label">
                    {`Drag & drop ${label || "file"} here, or click to select`}
                </span>
                {fileName && (
                    <div className="file-dropzone__selected">Selected: {fileName}</div>
                )}
                {!fileName && existingFileName && (
                    <div className="file-dropzone__existing">
                        Existing file: <strong>{existingFileName}</strong>
                    </div>
                )}
                {error && (
                    <div className="file-dropzone__error">{error}</div>
                )}
            </Dragger>
        </Card>
    );
};

export default FileDropzone;
