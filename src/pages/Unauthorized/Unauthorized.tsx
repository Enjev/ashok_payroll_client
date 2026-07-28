import React from 'react';
import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermission';

const Unauthorized: React.FC = () => {
    const navigate = useNavigate();
    const { hasPermission } = usePermissions();

    const handleBackHome = () => {
        if (hasPermission('DASHBOARD:VIEW_ALL')) {
            navigate('/');
        } else if (hasPermission('ATTENDANCE:VIEW_OWN')) {
            navigate('/attendance');
        } else {
            // fallback
            navigate(-1);
        }
    };

    return (
        <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <Result
                status="403"
                title="403"
                subTitle="Sorry, you are not authorized to access this page."
                extra={
                    <Button type="primary" onClick={handleBackHome}>
                        Back Home
                    </Button>
                }
            />
        </div>
    );
};

export default Unauthorized;
