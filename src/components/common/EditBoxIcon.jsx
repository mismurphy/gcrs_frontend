import { SvgIcon } from "@mui/material";

export default function EditBoxIcon(props) {
  return (
    <SvgIcon
      {...props}
      viewBox="0 0 24 24"
      sx={{
        fill: "none",
      }}
    >
      <path
        d="M6 3.5h7.5a1.5 1.5 0 0 1 1.5 1.5V7h-1.8V5.3H6.2v13.4h11.6V9.5H20V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z"
        fill="currentColor"
      />
      <path
        d="M13.7 4.9 18.6 9.8 11 17.4H6.1v-4.9L13.7 4.9Z"
        fill="currentColor"
      />
    </SvgIcon>
  );
}
