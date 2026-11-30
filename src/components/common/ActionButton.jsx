import { IconButton, Tooltip } from "@mui/material";

import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import VisibilityIcon from "@mui/icons-material/Visibility";
import EditSquareIcon from '@mui/icons-material/EditSquare';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CancelIcon from '@mui/icons-material/Cancel';
import EditBoxIcon from "./EditBoxIcon";
import SaveIcon from '@mui/icons-material/Save';
import HistoryIcon from '@mui/icons-material/History';
import ToggleOnIcon from '@mui/icons-material/ToggleOn';
import ToggleOffIcon from '@mui/icons-material/ToggleOff';
import { ArrowLeftRight, PersonCheck } from "react-bootstrap-icons";
import { Printer } from "lucide-react";
import { FaUpload } from "react-icons/fa";
/* -------------------------------------------------
   CENTRALIZED ACTION CONFIG
-------------------------------------------------- */
const ACTION_CONFIG = {
    add: {
        color: "#000000ff",
        backgroundColor: "#f18752",
        Icon: AddIcon,
        label: "Add",
    },
    edit: {
        color: "#356eafff",
        Icon: EditSquareIcon,
        label: "Edit",
    },
    create_dn: {
        color: "#356eafff",
        Icon: EditSquareIcon,
        label: "Create Delivery Note",
    },
    view: {
        color: "rgb(55 60 60)",
        Icon: VisibilityIcon,
        label: "View",
    },
    delete: {
        color: "#D32F2F",
        Icon: DeleteIcon,
        label: "Delete",
    },
    approve: {
        color: "#2E7D32",
        Icon: CheckCircleOutlineIcon,
        label: "Approve",
    },
    reject: {
        color: "#D32F2F",
        Icon: CancelIcon,
        label: "Reject",
    },
    save: {
        color: "#1565C0",
        Icon: SaveIcon,
        label: "Save",
    },
    history: {
        color: "#7b5cd6",
        Icon: HistoryIcon,
        label: "Change History",
    },
    revised: {
        color: "#35639eff",
        Icon: HistoryIcon,
        label: "Revised",
    },
    activate: {
        color: "#2E7D32",
        Icon: ToggleOnIcon,
        label: "Activate",
    },
    deactivate: {
        color: "#D32F2F",
        Icon: ToggleOffIcon,
        label: "Deactivate",
    },
    cancel: {
        color: "#D32F2F",
        Icon: CancelIcon,
        label: "Cancel",
    },
    delegation: {
        color: "#3ed219ff",
        Icon: PersonCheck,
        label: "Delegate",
    },
    print: {
        color: "#000000ff",
        Icon: Printer,
        label: "Print",
    },
    check: {
        color: "#2E7D32",
        Icon: ArrowLeftRight,
        label: "Check Transfer",
    },
    upload: {
        color: "#1565C0",
        Icon: FaUpload,
        label: "Upload",
    },
    writeoff: {
        color: "#2E7D32",
        Icon: ArrowLeftRight,
        label: "write off",
    },
    editSplit: { color: "#1565C0", Icon: EditBoxIcon, label: "Edit Split" },

};

/* -------------------------------------------------
   REUSABLE ACTION BUTTON
-------------------------------------------------- */
export default function ActionButton({ action, onClick, disabled, title }) {
    const config = ACTION_CONFIG[action];

    if (!config) return null;

    const { Icon, color, label } = config;
    const tooltipText = title || label;

    return (
        <Tooltip title={tooltipText}>
            <span>
                <IconButton
                    size="medium"
                    aria-label={tooltipText}

                    sx={{
                        color,
                        "&:hover": { opacity: 0.85 },
                    }}
                    onClick={onClick}
                    disabled={disabled}
                // title={label}
                >
                    <Icon fontSize="medium" />
                    {action === "add" && tooltipText}
                </IconButton>
            </span>
        </Tooltip>
    );
}
