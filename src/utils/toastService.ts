import { toast, ToastOptions, Id } from "react-toastify";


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

// Error message (uses toastId: message to deduplicate identical toasts)
// Keep this a function declaration. As `const error = () => ...` the production minifier (terser)
// compiled it to an empty function, so every error toast was silently dropped on staging.
function error(message: string) {
    toast.error(message, {
        ...toastConfig,
        toastId: message,
    });
}

/**
 * Error from a failed API call. Stays up long enough to read — server messages (e.g. which employees
 * clash with an existing payroll run) are too long for the 3 second default.
 */
const apiError = (err: unknown, fallback: string) => {
    const message =
        typeof err === "string" ? err : (err as any)?.message || fallback;
    toast.error(message || fallback, { ...toastConfig, autoClose: 10000 });
};

// Info message
const info = (message: string) => {
    toast.info(message, toastConfig);
};

// Warning message
const warning = (message: string) => {
    toast.warn(message, toastConfig);
};

/**
 * A toast for work that is still running — a report being generated, a file being built.
 *
 * Exists so that long operations do not have to fall back on Ant Design's `message.loading`,
 * which renders top-centre and ignores this service's placement entirely. Returns the toast id;
 * hand it to `resolve`, `reject` or `dismiss` when the work finishes.
 *
 * Unlike the other helpers this one never auto-closes: it stays until the caller settles it, so a
 * caller that forgets leaves a spinner on screen rather than silently losing the message.
 */
const loading = (message: string): Id =>
    toast.loading(message, {
        ...toastConfig,
        autoClose: false,
        closeOnClick: false,
        draggable: false,
    });

/** Turn a pending toast into a success, in place. */
const resolve = (id: Id, message: string) => {
    toast.update(id, {
        ...toastConfig,
        render: message,
        type: "success",
        isLoading: false,
    });
};

/** Turn a pending toast into an error, in place. */
const reject = (id: Id, message: string) => {
    toast.update(id, {
        ...toastConfig,
        render: message,
        type: "error",
        isLoading: false,
    });
};

/** Remove a pending toast without settling it either way. */
const dismiss = (id?: Id) => {
    if (id === undefined) {
        toast.dismiss();
        return;
    }
    toast.dismiss(id);
};

// Export toast service
const toastService = {
    success,
    error,
    apiError,
    info,
    warning,
    loading,
    resolve,
    reject,
    dismiss,
};

export default toastService;
