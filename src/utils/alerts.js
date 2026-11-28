import Swal from "sweetalert2";

export const swalSuccess = (title, text) =>
    Swal.fire({
        icon: "success",
        title,
        text,
        timer: 1800,
        showConfirmButton: false,
    });

export const swalSuccess2 = (title, text) =>
    Swal.fire({
        icon: "success",
        title,
        text,
        confirmButtonColor: "#3085d6",
        showConfirmButton: true,
        timer: 1500,
    });

export const swalError = (title, text) =>
    Swal.fire({
        icon: "error",
        title,
        text,
        confirmButtonColor: "#dc2626",
    });

export const swalWarning = (title, text) =>
    Swal.fire({
        icon: "warning",
        title,
        text,
        confirmButtonColor: "#f59e0b",
    });



export const swalInfo = (title, text = "") =>
    Swal.fire({
        icon: "info",
        title,
        text,
        confirmButtonColor: "#2563eb",
    });

/* =========================
   CONFIRMATION DIALOG
========================= */

export const swalConfirm = async ({
    title = "Are you sure?",
    text = "You won't be able to revert this!",
    confirmText = "Yes",
    cancelText = "Cancel",
    icon = "warning",
}) => {
    const result = await Swal.fire({
        title,
        text,
        icon,
        showCancelButton: true,
        confirmButtonText: confirmText,
        cancelButtonText: cancelText,
        confirmButtonColor: "#dc2626",
        cancelButtonColor: "#6b7280",
    });

    return result.isConfirmed;
};

/* =========================
   LOADING / PROCESSING
========================= */

export const swalLoading = (title = "Please wait...", text = "") =>
    Swal.fire({
        title,
        text,
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
            Swal.showLoading();
        },
    });

export const swalClose = () => Swal.close();

/* =========================
   TOAST NOTIFICATIONS
========================= */

export const swalToast = (icon, title) =>
    Swal.fire({
        toast: true,
        position: "top-end",
        icon,
        title,
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true,
    });

export const toastSuccess = (title) => swalToast("success", title);
export const toastError = (title) => swalToast("error", title);
export const toastWarning = (title) => swalToast("warning", title);
export const toastInfo = (title) => swalToast("info", title);