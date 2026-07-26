import { toast, ToastOptions } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Define the correct type for toast configuration
const toastConfig: ToastOptions = {
    position: "top-right",
    autoClose: 3000, // Close after 3 seconds
    hideProgressBar: false,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: true,
    theme: "colored",
};

// Success message
const success = (message: string) => {
    toast.success(message, toastConfig);
};

// Error message
const error = (message: string) => {
    toast.error(message, toastConfig);
};

// Info message
const info = (message: string) => {
    toast.info(message, toastConfig);
};

// Warning message
const warning = (message: string) => {
    toast.warn(message, toastConfig);
};

// Export toast service
const toastService = {
    success,
    error,
    info,
    warning,
};

export default toastService;
